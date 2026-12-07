#!/usr/bin/env bash
set -euo pipefail
case "$ARM" in
  speech)
    python -m pip install 'sherpa-onnx==1.12.31' numpy pycantonese==4.3.0
    model=sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2025-09-09
    curl -fsSL --retry 2 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$model.tar.bz2" | tar xj -C "$RUNNER_TEMP"
    export VOCE_SENSEVOICE_DIR="$RUNNER_TEMP/$model"
    python tests/voce_media_pilot.py speech ;;
  names)
    python -m pip install 'pip==24.0' 'setuptools<70' wheel 'numpy<2' 'Cython<3'
    python -m pip install --index-url https://download.pytorch.org/whl/cpu 'torch==2.2.2' 'torchaudio==2.2.2'
    python -m pip install --no-build-isolation 'fairseq==0.12.2'
    curl -fsSL --retry 2 https://github.com/AI4Bharat/IndicXlit/releases/download/v1.0/indicxlit-en-indic-v1.0.zip -o "$RUNNER_TEMP/xlit.zip"
    unzip -q "$RUNNER_TEMP/xlit.zip" -d "$RUNNER_TEMP/xlit"
    checkpoint=$(find "$RUNNER_TEMP/xlit" -name indicxlit.pt -print -quit)
    export VOCE_INDICXLIT_DIR="$(dirname "$(dirname "$checkpoint")")"
    if [[ ! -f "$VOCE_INDICXLIT_DIR/lang_list.txt" ]]; then
      printf '%s\n' as bn brx en gom gu hi kn ks mai ml mni mr ne or pa sa sd si ta te ur > "$VOCE_INDICXLIT_DIR/lang_list.txt"
    fi
    python tests/voce_media_pilot.py names ;;
  soundtrack)
    git clone --quiet https://github.com/JorenSix/Panako.git "$RUNNER_TEMP/panako"
    git -C "$RUNNER_TEMP/panako" checkout -q f1248f7a35a06af449f02f7df33c4cfdc1aeedc1
    (cd "$RUNNER_TEMP/panako" && bash gradlew --no-daemon shadowJar)
    export VOCE_PANAKO_JAR=$(find "$RUNNER_TEMP/panako/build/libs" -name '*-all.jar' -print -quit)
    python -m pip install numpy scipy
    python tests/voce_media_pilot.py soundtrack ;;
  olmocr|ministral)
    python -m pip install Pillow nltk==3.9.2
    export VOCE_OCR_MODEL="$ARM"
    bash tests/voce_media_page.sh ;;
  *) exit 1 ;;
esac
