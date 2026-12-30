#!/usr/bin/env python3
"""Batch translation worker for the local Hy-MT2-1.8B model.

Loads the model once and translates a JSONL request file, writing one JSONL
result per request. Intended to be run with the local CUDA venv:

  F:/pdinfra/.venv-cuda/Scripts/python.exe scripts/local_mt/hy_mt2_batch.py \
    --input requests.jsonl --output drafts.jsonl --resume

Request line: {"seq": 1, "food_id": "...", "source_text": "..."}
Result line:  {"seq": 1, "food_id": "...", "source_text": "...", "draft_zh": "..."}

The model is a plain text translator: it produces ONLY a draft `food_name_zh`.
Quality grades, notes, uniqueness and terminology compliance are decided later
by an agent / deterministic checks. For Danish/Finnish/Norwegian/Swedish source
data, pass the English reference column (`food_name_en`) as source_text.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

DEFAULT_MODEL_DIR = Path(os.environ.get("HY_MT2_MODEL_DIR", r"F:\Models\Hy-MT2-1.8B"))
EN_PROMPT = (
    "Translate the following text into {target}. Note that you should only output "
    "the translated result without any additional explanation:\n\n{text}"
)
ZH_PROMPT = (
    "将以下文本翻译为 {target}，注意只需要输出翻译后的结果，不要额外解释：\n\n{text}"
)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Hy-MT2-1.8B batch food-name translator")
    p.add_argument("--input", required=True, help="input JSONL (seq, food_id, source_text)")
    p.add_argument("--output", required=True, help="output JSONL")
    p.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    p.add_argument("--prompt-lang", choices=("en", "zh"), default="en")
    p.add_argument("--target", default="Chinese", help="target language full name (for en prompt: Chinese)")
    p.add_argument("--max-new-tokens", type=int, default=128)
    p.add_argument("--limit", type=int, default=0, help="translate at most N new requests (0 = all)")
    p.add_argument("--resume", action="store_true", help="skip seq already present in output")
    p.add_argument("--quiet", action="store_true")
    return p


def main() -> int:
    args = build_parser().parse_args()
    in_path = Path(args.input)
    out_path = Path(args.output)
    model_dir = Path(args.model_dir)
    if not in_path.is_file():
        print(f"missing input: {in_path}", file=sys.stderr)
        return 2
    if not (model_dir / "model.safetensors").is_file():
        print(f"missing model weights: {model_dir / 'model.safetensors'}", file=sys.stderr)
        return 4

    requests = []
    seen = set()
    with in_path.open(encoding="utf-8") as fh:
        for lineno, line in enumerate(fh, 1):
            line = line.strip()
            if not line:
                continue
            obj = json.loads(line)
            seq = obj.get("seq")
            text = str(obj.get("source_text") or "").strip()
            if seq is None or not text:
                print(f"{in_path}:{lineno}: missing seq/source_text", file=sys.stderr)
                return 2
            if seq in seen:
                print(f"{in_path}:{lineno}: duplicate seq {seq}", file=sys.stderr)
                return 2
            seen.add(seq)
            requests.append(obj)

    done = set()
    if args.resume and out_path.exists():
        for line in out_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                done.add(json.loads(line)["seq"])
            except Exception:
                continue
    else:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text("", encoding="utf-8")

    pending = [r for r in requests if r["seq"] not in done]
    if args.limit and args.limit > 0:
        pending = pending[: args.limit]

    if not pending:
        print(json.dumps({"requests": len(requests), "already_done": len(done), "translated": 0}), file=sys.stderr)
        return 0

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    t0 = time.perf_counter()
    tokenizer = AutoTokenizer.from_pretrained(str(model_dir), trust_remote_code=True, local_files_only=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = AutoModelForCausalLM.from_pretrained(
        str(model_dir), dtype=torch.bfloat16, trust_remote_code=True, local_files_only=True
    ).to(device).eval()
    load_s = time.perf_counter() - t0
    if not args.quiet:
        print(f"[batch] load {load_s:.2f}s device={device} pending={len(pending)}", file=sys.stderr)

    template = EN_PROMPT if args.prompt_lang == "en" else ZH_PROMPT
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("a", encoding="utf-8") as out:
        for idx, req in enumerate(pending, 1):
            text = str(req["source_text"]).strip()
            prompt = template.format(target=args.target, text=text)
            t1 = time.perf_counter()
            rec = {"seq": req["seq"], "food_id": req.get("food_id"), "source_text": text}
            try:
                enc = tokenizer.apply_chat_template(
                    [{"role": "user", "content": prompt}],
                    add_generation_prompt=True,
                    return_tensors="pt",
                    return_dict=True,
                    tokenize=True,
                )
                inputs = {k: v.to(model.device) for k, v in enc.items() if k in ("input_ids", "attention_mask")}
                plen = int(inputs["input_ids"].shape[-1])
                with torch.inference_mode():
                    output = model.generate(**inputs, max_new_tokens=args.max_new_tokens, do_sample=False)
                draft = tokenizer.decode(output[0][plen:], skip_special_tokens=True).strip()
                rec["draft_zh"] = draft.replace("\r", " ").replace("\n", " ").strip()
            except Exception as exc:  # keep going; caller can retry/flag
                rec["error"] = f"{type(exc).__name__}: {exc}"
            rec["elapsed_ms"] = int((time.perf_counter() - t1) * 1000)
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
            out.flush()
            if not args.quiet and (idx % 20 == 0 or idx == len(pending)):
                elapsed = time.perf_counter() - t0
                print(f"[batch] {idx}/{len(pending)} elapsed={elapsed:.1f}s", file=sys.stderr)

    total_s = time.perf_counter() - t0
    summary = {
        "requests": len(requests),
        "already_done": len(done),
        "translated": len(pending),
        "load_s": round(load_s, 2),
        "total_s": round(total_s, 2),
        "sec_per_item": round(total_s / len(pending), 3),
        "model_dir": str(model_dir),
    }
    print(json.dumps(summary), file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
