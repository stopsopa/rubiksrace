
#
# One time build of everything the browser needs (the same script is executed locally and in github actions):
#
#   - build/preprocessed.js    env vars from .env exposed to the browser (mask: EXPOSE_EXTRA_ENV_VARIABLES)
#   - src/vendor/*.js          libraries copied from node_modules, to import them in the browser without a bundler
#   - src/**/*.js              each src/**/*.ts transpiled individually, next to the original (no bundling)
#
# Usage (from any directory):
#
#   /bin/bash build.sh          (or: xx build)
#
# For development with watch mode and the server see dev.sh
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

cd "${_DIR}"

# let's not enable it here
# because some scripts here will use node some only in CI
# and by fixing this export here additional logs will appear in CI mode
#           Debugger listening on ws://127.0.0.1:35133/beec5c79-0b8f-43c1-b83a-f9ebc185d9a9
#           For help, see: https://nodejs.org/en/docs/inspector
# let's individual sh files called from here decide if they need this export or not
# export NODE_OPTIONS="" 

set -e

if [[ ! -f ".env" ]]; then

  echo "${0} error: file .env doesn't exist in >$(pwd)<"

  exit 1
fi

source ".env"

if [[ ! -f ".env.sh" ]]; then

  echo "${0} error: file .env.sh doesn't exist in >$(pwd)<"

  exit 1
fi

source ".env.sh"

if [[ "${PROJECT_NAME}" = "" ]]; then

  echo "${0} error: env var PROJECT_NAME is not defined, PROJECT_NAME=>${PROJECT_NAME}<"

  exit 1
fi

if [[ "${EXPOSE_EXTRA_ENV_VARIABLES}" = "" ]]; then

  echo "${0} error: env var EXPOSE_EXTRA_ENV_VARIABLES is not defined, EXPOSE_EXTRA_ENV_VARIABLES=>${EXPOSE_EXTRA_ENV_VARIABLES}<"

  exit 1
fi

if [[ ! -d "node_modules" ]]; then

  pnpm install --frozen-lockfile
fi

# build/preprocessed.js - env vars exposed to the browser
pnpm run preprocessor

# src/vendor/canvas-confetti.js - copy of the library from node_modules, to import it in the browser without bundler
pnpm run vendor

# src/**/*.ts -> src/**/*.js (each file transpiled individually, next to the original, no bundling)
pnpm run transpile

# build/leaderboard.entry.bundle.js - the only bundled part: account of the leaderboard (firebase + react), see pages/rubiksrace/leaderboard.entry.tsx
pnpm run bundle
