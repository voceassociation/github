#!/usr/bin/env bash
set -euo pipefail
case "$ARM" in
  speech|voxtral)
    python -m pip install 'sherpa-onnx==1.12.31' numpy pycantonese==4.3.0
    model=sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2025-09-09
    curl -fsSL --retry 2 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$model.tar.bz2" | tar xj -C "$RUNNER_TEMP"
    export VOCE_SENSEVOICE_DIR="$RUNNER_TEMP/$model"
    if [[ $ARM == voxtral ]]; then
      sudo apt-get install -y libopenblas-dev
      git clone --quiet https://github.com/antirez/voxtral.c.git "$RUNNER_TEMP/voxtral-src"
      git -C "$RUNNER_TEMP/voxtral-src" checkout -q 134d366c24d20c64b614a3dcc8bda2a6922d077d
      make -C "$RUNNER_TEMP/voxtral-src" blas
      export VOCE_VOXTRAL_BIN="$RUNNER_TEMP/voxtral-src/voxtral"
      export VOCE_VOXTRAL_DIR="$RUNNER_TEMP/voxtral-weights"
      mkdir "$VOCE_VOXTRAL_DIR"
      for item in consolidated.safetensors params.json tekken.json; do
        curl -fsSL --retry 2 --max-time 600 "https://huggingface.co/mistralai/Voxtral-Mini-4B-Realtime-2602/resolve/2769294da9567371363522aac9bbcfdd19447add/$item" -o "$VOCE_VOXTRAL_DIR/$item"
      done
      export OPENBLAS_NUM_THREADS=3
    fi
    python tests/voce_media_pilot.py speech ;;
  names)
    python -m pip install 'pip==24.0' 'setuptools<70' wheel 'numpy<2' 'Cython<3'
    python -m pip install --index-url https://download.pytorch.org/whl/cpu 'torch==1.13.1' 'torchaudio==0.13.1'
    MAX_JOBS=2 python -m pip install --no-build-isolation 'git+https://github.com/facebookresearch/fairseq.git@4a388e64cd646ed7d7ad8de8fae55df2b8eea91d'
    curl -fsSL --retry 2 https://github.com/AI4Bharat/IndicXlit/releases/download/v1.0/indicxlit-en-indic-v1.0.zip -o "$RUNNER_TEMP/xlit.zip"
    unzip -q "$RUNNER_TEMP/xlit.zip" -d "$RUNNER_TEMP/xlit"
    checkpoint=$(find "$RUNNER_TEMP/xlit" -name indicxlit.pt -print -quit)
    export VOCE_INDICXLIT_DIR="$(dirname "$(dirname "$checkpoint")")"
    if [[ ! -f "$VOCE_INDICXLIT_DIR/lang_list.txt" ]]; then
      printf '%s\n' en as bn brx gom gu hi kn ks mai ml mni mr ne or pa sa sd si ta te ur > "$VOCE_INDICXLIT_DIR/lang_list.txt"
    fi
    python tests/voce_media_pilot.py names ;;
  soundtrack)
    git clone --quiet https://github.com/JorenSix/Panako.git "$RUNNER_TEMP/panako"
    git -C "$RUNNER_TEMP/panako" checkout -q f1248f7a35a06af449f02f7df33c4cfdc1aeedc1
    # Prefer the public Google Maven Central mirror on shared CI egress.
    cat > "$RUNNER_TEMP/central.gradle" <<'GRADLE'
beforeSettings { settings ->
    settings.pluginManagement.repositories {
        maven { url 'https://maven-central.storage-download.googleapis.com/maven2/' }
        gradlePluginPortal()
    }
}
allprojects {
    repositories { maven { url 'https://maven-central.storage-download.googleapis.com/maven2/' } }
}
GRADLE
    (cd "$RUNNER_TEMP/panako" && bash gradlew --no-daemon -I "$RUNNER_TEMP/central.gradle" shadowJar)
    export VOCE_PANAKO_JAR=$(find "$RUNNER_TEMP/panako/build/libs" -name '*-all.jar' -print -quit)
    python -m pip install numpy scipy
    python tests/voce_media_pilot.py soundtrack ;;
  olmocr|ministral)
    python -m pip install Pillow nltk==3.9.2
    export VOCE_OCR_MODEL="$ARM"
    bash tests/voce_media_page.sh ;;
  *) exit 1 ;;
esac
