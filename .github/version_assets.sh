
#
# Makes a deploy safe against the cache of the browsers. Executed only in github actions, after build.sh.
#
# The problem: the game is ~35 separate files (native ES modules, no bundling) with constant urls, and GitHub Pages
# let the browsers cache each of them for 10 minutes. Right after a deploy a browser can mix old cached files
# with new ones, and when a change touched two of them at once the game is broken for that player.
#
# The solution: all files which import each other are copied to a directory named after the commit
#
#     src/libs  src/styles  src/vendor  src/img  src/*.js   ->   src/<version>/...
#
# and the html files (the only ones with stable urls) are changed to load everything from there.
# Imports between the files are relative, so they need no change. New deploy = new urls of everything at once.
#
# The service worker (src/sw.js, see src/sw.ts) also keeps its url, and is told about the deploy here:
#   - the version is written into it: a browser installs a new worker when that file is different than the one it has
#   - src/precache.json is generated: list of all files of this version, the worker downloads them when it is installed,
#     so the game works offline after one visit
#
# Usage:
#
#   /bin/bash .github/version_assets.sh              version from env var GITHUB_SHA (first 8 characters)
#   /bin/bash .github/version_assets.sh my-version   version given explicitly
#
# WARNING: it changes src/*.html in place. Fine in the pipeline (fresh checkout), don't run it in your working copy
# (if you did: git checkout src/*.html && rm -rf src/<version>)
#

_SHELL="$(ps -p $$ -o comm=)"; # bash || sh || zsh
_SHELL="$(basename ${_SHELL//-/})"
case ${_SHELL} in
  zsh)
    _DIR="$( cd "$( dirname "${(%):-%x}" )" && pwd -P )"
    ;;
  sh)
    # be carefull this will not work when sourcing this file in sh shell
    # will though work when called /bin/sh my_script.sh from any shell
    _DIR="$( cd "$( dirname "${0}" )" && pwd -P )"
    ;;
  *)
    _DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd -P )"
    ;;
esac

_ROOT="$(cd "${_DIR}/.." && pwd)"

cd "${_ROOT}"

set -e

VERSION="${1}"

if [[ "${VERSION}" = "" ]]; then

  VERSION="${GITHUB_SHA::8}"
fi

if ! [[ "${VERSION}" =~ ^[a-zA-Z0-9_-]+$ ]]; then

  echo "${0} error: version is not defined or contains not allowed characters, give it as the first argument or through GITHUB_SHA, VERSION=>${VERSION}<"

  exit 1
fi

if [[ ! -f "src/rubiks-mount.entry.js" ]]; then

  echo "${0} error: src/rubiks-mount.entry.js doesn't exist, run /bin/bash build.sh first"

  exit 1
fi

TARGET="src/${VERSION}"

rm -rf "${TARGET}"

mkdir -p "${TARGET}"

cp -R src/libs src/styles src/vendor src/img "${TARGET}/"

cp src/*.js "${TARGET}/"

for HTML in src/*.html
do
  # -i.bak + rm: the only form of "edit in place" which works in both GNU sed (linux) and BSD sed (mac)
  sed -E -i.bak \
    -e "s#\"\./([a-z-]+\.entry\.js)\"#\"./${VERSION}/\1\"#g" \
    -e "s#\"\./libs/#\"./${VERSION}/libs/#g" \
    -e "s#\"\.\./css/([a-z-]+\.css)\"#\"../css/\1?v=${VERSION}\"#g" \
    -e "s#\"\.\./build/preprocessed\.js\"#\"../build/preprocessed.js?v=${VERSION}\"#g" \
    "${HTML}"

  rm "${HTML}.bak"
done

# ---- service worker

if [[ ! -f "src/sw.js" ]]; then

  echo "${0} error: src/sw.js doesn't exist, run /bin/bash build.sh first"

  exit 1
fi

sed -E -i.bak -e "s#^const VERSION = \"dev\";#const VERSION = \"${VERSION}\";#" "src/sw.js"

rm "src/sw.js.bak"

if ! grep -q "^const VERSION = \"${VERSION}\";" "src/sw.js"; then

  echo "${0} error: version was not written to src/sw.js, line >const VERSION = \"dev\";< not found there"

  exit 1
fi

# urls relative to src/sw.js, the same ones the html files and the modules ask for:
#   the page, css and env vars (with ?v=), and every file of the game from src/<version>/ a browser can ask for
{
  echo "./game.html"

  for CSS in css/*.css
  do
    echo "../${CSS}?v=${VERSION}"
  done

  echo "../build/preprocessed.js?v=${VERSION}"

  (
    cd src
    find "${VERSION}" -type f \( -name "*.js" -o -name "*.css" -o -name "*.jpg" -o -name "*.png" -o -name "*.svg" \) \
      ! -name "sw.js" ! -name "giphy-test.entry.js" | sort | sed -e "s#^#./#"
  )
} | sed -e 's#\\#\\\\#g' -e 's#"#\\"#g' -e 's#^#  "#' -e 's#$#",#' | sed -e '$ s#,$##' > "src/precache.list"

{
  echo "["
  cat "src/precache.list"
  echo "]"
} > "src/precache.json"

rm "src/precache.list"

cat <<EEE

${0}: files copied to ${TARGET}, src/sw.js has the version, src/precache.json lists $(grep -c '"' src/precache.json) files, html files now load:

$(grep -hoE "(src|href)=\"[^\"]*${VERSION}[^\"]*\"|from \"[^\"]*${VERSION}[^\"]*\"" src/*.html | sort -u | sed 's/^/    /')

EEE
