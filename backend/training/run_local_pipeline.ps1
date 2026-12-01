$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$TrainVenv = Join-Path $PSScriptRoot "venv_train"
$VenvPy = Join-Path $TrainVenv "Scripts\python.exe"
$BasePy = (Resolve-Path "..\venv\Scripts\python.exe").Path

if (-not (Test-Path $VenvPy)) {
    Write-Host "1. Tạo môi trường train riêng tại $TrainVenv (không ảnh hưởng backend\venv)..." -ForegroundColor Cyan
    & $BasePy -m venv $TrainVenv
}

Write-Host "2. Cài PyTorch CUDA (hỗ trợ RTX 5070) & thư viện LoRA/GGUF..." -ForegroundColor Cyan
& $VenvPy -m pip install --upgrade pip
& $VenvPy -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128
& $VenvPy -m pip install -r requirements-train.txt

Write-Host "3. Kiểm tra GPU CUDA..." -ForegroundColor Cyan
& $VenvPy -c "import torch; assert torch.cuda.is_available(), 'Không nhận CUDA GPU!'; print('GPU ready:', torch.cuda.get_device_name(0))"

Write-Host "4. Sinh dataset & Fine-tune LoRA Qwen2.5-0.5B-Instruct..." -ForegroundColor Cyan
& $VenvPy generate_dataset.py
& $VenvPy train_lora.py --epochs 3 --batch-size 4 --grad-accum 4

Write-Host "5. Xuất model sang GGUF (q8_0) & nạp vào Ollama (nếu đã cài)..." -ForegroundColor Cyan
& $VenvPy export_gguf.py --outtype q8_0 --register-ollama

Write-Host "Hoàn tất quy trình Fine-tune -> GGUF -> Modelfile!" -ForegroundColor Green
