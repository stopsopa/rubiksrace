
#
# Everything which has to pass before a push, in one command: full build and then all unit tests.
# The same two steps are executed in github actions (.github/workflows/pipeline.yml).
#
# If any of the steps fails this script exits with non zero exit code.
#
# Usage (from any directory):
#
#   /bin/bash testall.sh        (or: xx testall)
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

export NODE_OPTIONS=""

set -e

/bin/bash build.sh

pnpm run typecheck

cat <<EEE

    UNIT TESTS:

EEE

/bin/bash test.sh
