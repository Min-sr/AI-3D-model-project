"""
Script Fine-tune Qwen2.5-0.5B-Instruct bằng LoRA (PEFT) cho tác vụ NLU thời trang.
Hỗ trợ chạy trên GPU laptop (RTX 5070 8GB) hoặc Google Colab (T4/L4).

Ví dụ chạy:
  python train_lora.py --epochs 3 --batch-size 4 --grad-accum 4
  python train_lora.py --dry-run-check
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

BASE_MODEL = os.getenv("BASE_MODEL", "Qwen/Qwen2.5-0.5B-Instruct")
DEFAULT_DATA = Path(os.getenv("DATA_PATH", str(Path(__file__).resolve().parent / "train_data.jsonl")))
DEFAULT_OUT = Path(
    os.getenv("MODEL_PATH", str(Path(__file__).resolve().parent / "outputs" / "muji-stylist-qwen2.5-0.5b"))
)


def validate_jsonl(data_path: Path) -> list[dict]:
    if not data_path.exists():
        raise FileNotFoundError(
            f"Không tìm thấy dataset: {data_path}. Hãy chạy generate_dataset.py trước."
        )
    rows: list[dict] = []
    with data_path.open("r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            item = json.loads(line)
            msgs = item.get("messages", [])
            if len(msgs) != 3:
                raise ValueError(
                    f"Dòng {line_no}: mỗi mẫu cần đủ 3 messages (system/user/assistant)."
                )
            sys_content = str(msgs[0].get("content") or "")
            asst_content = str(msgs[2].get("content") or "").strip()
            if not asst_content:
                raise ValueError(f"Dòng {line_no}: assistant content bị rỗng.")
            if "chỉ trả về JSON" in sys_content:
                json.loads(asst_content)
            rows.append(item)
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fine-tune LoRA Qwen2.5-0.5B-Instruct cho MUJI AI Stylist"
    )
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--base-model", type=str, default=BASE_MODEL)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--grad-accum", type=int, default=4)
    parser.add_argument("--lr", type=float, default=2e-4)
    parser.add_argument("--max-length", type=int, default=768)
    parser.add_argument("--max-steps", type=int, default=-1)
    parser.add_argument(
        "--allow-cpu",
        action="store_true",
        help="Cho phép train trên CPU nếu không có GPU CUDA (rất chậm).",
    )
    parser.add_argument(
        "--dry-run-check",
        action="store_true",
        help="Chỉ kiểm tra dataset, không chạy train.",
    )
    args = parser.parse_args()

    rows = validate_jsonl(args.data)
    print(f"[OK] Dataset hợp lệ: {len(rows)} mẫu ChatML tại {args.data}")
    if args.dry_run_check:
        return

    import torch
    from datasets import Dataset
    from peft import LoraConfig, TaskType, get_peft_model
    from transformers import (
        AutoModelForCausalLM,
        AutoTokenizer,
        DataCollatorForSeq2Seq,
        Trainer,
        TrainingArguments,
    )

    has_cuda = torch.cuda.is_available()
    if not has_cuda and not args.allow_cpu:
        raise RuntimeError(
            "PyTorch hiện chưa nhận GPU CUDA (torch.cuda.is_available() == False). "
            "Hãy chạy qua run_local_pipeline.ps1 (cài PyTorch CUDA cho RTX 5070), "
            "hoặc dùng Google Colab GPU, hoặc thêm --allow-cpu nếu muốn thử trên CPU."
        )

    use_bf16 = has_cuda and torch.cuda.is_bf16_supported()
    use_fp16 = has_cuda and not use_bf16
    dtype = torch.bfloat16 if use_bf16 else (torch.float16 if use_fp16 else torch.float32)
    print(f"Đang nạp model {args.base_model} (cuda={has_cuda}, dtype={dtype})...")

    tokenizer = AutoTokenizer.from_pretrained(args.base_model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        dtype=dtype,
        trust_remote_code=True,
    )
    if has_cuda:
        model = model.to("cuda")

    lora_config = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        target_modules=[
            "q_proj",
            "k_proj",
            "v_proj",
            "o_proj",
            "gate_proj",
            "up_proj",
            "down_proj",
        ],
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    def tokenize_sample(example: dict) -> dict:
        prompt_only = tokenizer.apply_chat_template(
            example["messages"][:2],
            tokenize=False,
            add_generation_prompt=True,
        )
        full_text = tokenizer.apply_chat_template(
            example["messages"],
            tokenize=False,
            add_generation_prompt=False,
        )
        prompt_ids = tokenizer(
            prompt_only, truncation=True, max_length=args.max_length
        )["input_ids"]
        tokenized = tokenizer(full_text, truncation=True, max_length=args.max_length)
        labels = list(tokenized["input_ids"])
        prompt_len = min(len(prompt_ids), len(labels))
        labels[:prompt_len] = [-100] * prompt_len
        tokenized["labels"] = labels
        return tokenized

    raw_ds = Dataset.from_list(rows)
    train_ds = raw_ds.map(tokenize_sample, remove_columns=raw_ds.column_names)

    adapter_dir = args.output_dir / "lora_adapter"
    merged_dir = args.output_dir / "merged_hf"
    adapter_dir.mkdir(parents=True, exist_ok=True)
    merged_dir.mkdir(parents=True, exist_ok=True)

    training_args = TrainingArguments(
        output_dir=str(args.output_dir / "checkpoints"),
        num_train_epochs=args.epochs,
        max_steps=args.max_steps,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        warmup_steps=5,
        logging_steps=10,
        save_strategy="epoch",
        bf16=use_bf16,
        fp16=use_fp16,
        report_to="none",
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_ds,
        data_collator=DataCollatorForSeq2Seq(
            tokenizer=tokenizer,
            padding=True,
            label_pad_token_id=-100,
        ),
    )
    trainer.train()

    # Lưu LoRA adapter & merge thẳng vào base weights để xuất GGUF
    model.save_pretrained(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))

    merged_model = model.merge_and_unload()
    merged_model.save_pretrained(str(merged_dir), safe_serialization=True)
    tokenizer.save_pretrained(str(merged_dir))
    print(f"Hoàn tất! Adapter lưu tại {adapter_dir} | Merged HF model lưu tại {merged_dir}")


if __name__ == "__main__":
    main()
