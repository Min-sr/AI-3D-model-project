"""
Chuyển model HuggingFace đã merge (merged_hf) sang định dạng GGUF (Q8_0 / F16)
và nạp vào Ollama dưới tên 'muji-stylist' thông qua Modelfile.gguf.

Cách chạy:
  python export_gguf.py --outtype q8_0 --register-ollama
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_MERGED_DIR = BASE_DIR / "outputs" / "muji-stylist-qwen2.5-0.5b" / "merged_hf"
DEFAULT_GGUF_OUT = BASE_DIR / "outputs" / "muji-stylist-qwen2.5-0.5b-q8_0.gguf"
LLAMA_CPP_DIR = BASE_DIR / ".tools" / "llama.cpp"
MODELFILE_GGUF_PATH = BASE_DIR / "Modelfile.gguf"


def ensure_llama_cpp(llama_dir: Path) -> Path:
    converter = llama_dir / "convert_hf_to_gguf.py"
    if converter.exists():
        return converter

    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Không tìm thấy git để tải llama.cpp convert_hf_to_gguf.py.")

    llama_dir.parent.mkdir(parents=True, exist_ok=True)
    print(f"Đang clone llama.cpp (--depth 1) vào {llama_dir}...")
    subprocess.run(
        [git_bin, "clone", "--depth", "1", "https://github.com/ggml-org/llama.cpp.git", str(llama_dir)],
        check=True,
    )
    if not converter.exists():
        raise FileNotFoundError(f"Không tìm thấy {converter} sau khi clone llama.cpp.")
    return converter


def write_modelfile_gguf(gguf_path: Path, out_modelfile: Path) -> None:
    rel_or_abs = f"./{gguf_path.relative_to(BASE_DIR).as_posix()}" if gguf_path.is_relative_to(BASE_DIR) else str(gguf_path)
    content = f'''# Modelfile cho model Qwen2.5-0.5B LoRA đã fine-tune & convert sang GGUF
FROM {rel_or_abs}

TEMPLATE """{{{{- if .System }}}}<|im_start|>system
{{{{ .System }}}}<|im_end|>
{{{{ end }}}}{{{{- range .Messages }}}}{{{{- if eq .Role "user" }}}}<|im_start|>user
{{{{ .Content }}}}<|im_end|>
{{{{ else if eq .Role "assistant" }}}}<|im_start|>assistant
{{{{ .Content }}}}<|im_end|>
{{{{ end }}}}{{{{- end }}}}<|im_start|>assistant
"""

PARAMETER stop "<|im_start|>"
PARAMETER stop "<|im_end|>"
PARAMETER temperature 0.2
PARAMETER top_p 0.9
PARAMETER num_ctx 2048

SYSTEM """Bạn là bộ phân tích yêu cầu thời trang cho cửa hàng MUJI. Hãy trích xuất câu nói hiện tại của khách hàng thành JSON thuần theo schema: {{"intent": "search_product|size_advice|outfit_advice|general_chat|feedback_dislike|feedback_like|price_objection", "item_type": null, "tags": [], "exclude_tags": [], "exclude_material": null, "material": null, "color": null, "gender": null, "only_new": false, "fit_pref": null, "height_cm": null, "weight_kg": null, "chest_cm": null, "waist_cm": null, "hip_cm": null, "max_price": null, "need_outfit": false, "search_query": ""}}. Chỉ sử dụng tag hợp lệ trong danh mục chuẩn và chỉ trả về JSON."""
'''
    out_modelfile.write_text(content, encoding="utf-8")
    print(f"[OK] Đã tạo/cập nhật {out_modelfile} trỏ tới {rel_or_abs}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert merged HF Qwen2.5 model sang GGUF & tạo Modelfile.gguf")
    parser.add_argument("--merged-dir", type=Path, default=DEFAULT_MERGED_DIR)
    parser.add_argument("--outfile", type=Path, default=DEFAULT_GGUF_OUT)
    parser.add_argument("--outtype", type=str, default="q8_0", choices=["f16", "bf16", "q8_0", "f32"])
    parser.add_argument("--register-ollama", action="store_true", help="Tự chạy ollama create muji-stylist -f Modelfile.gguf")
    args = parser.parse_args()

    if not args.merged_dir.exists():
        raise FileNotFoundError(
            f"Chưa thấy thư mục model đã merge: {args.merged_dir}. Hãy chạy train_lora.py trước."
        )

    converter = ensure_llama_cpp(LLAMA_CPP_DIR)
    args.outfile.parent.mkdir(parents=True, exist_ok=True)

    print(f"Đang convert {args.merged_dir} -> {args.outfile} (outtype={args.outtype})...")
    subprocess.run(
        [
            sys.executable,
            str(converter),
            str(args.merged_dir),
            "--outfile",
            str(args.outfile),
            "--outtype",
            args.outtype,
        ],
        check=True,
    )
    print(f"[OK] Xuất file GGUF thành công: {args.outfile}")

    write_modelfile_gguf(args.outfile, MODELFILE_GGUF_PATH)

    if args.register_ollama:
        ollama_bin = shutil.which("ollama")
        if not ollama_bin:
            print("[Chú ý] Chưa cài Ollama trên máy. Sau khi cài Ollama, chạy lệnh sau trong backend\\training:")
            print("  ollama create muji-stylist -f Modelfile.gguf")
            return
        print("Đang nạp model vào Ollama: ollama create muji-stylist -f Modelfile.gguf...")
        subprocess.run(
            [ollama_bin, "create", "muji-stylist", "-f", str(MODELFILE_GGUF_PATH)],
            cwd=str(BASE_DIR),
            check=True,
        )
        print("[OK] Model 'muji-stylist' đã sẵn sàng trên Ollama!")


if __name__ == "__main__":
    main()
