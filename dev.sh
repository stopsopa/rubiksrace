
#
# Local development: starts everything needed to work on the game and stays in the foreground showing the logs.
#
#   - generates build/preprocessed.js (env vars exposed to the browser) and src/vendor/* (libraries copied from node_modules)
#   - tsc in watch mode: each src/**/*.ts is transpiled to *.js next to it on every change (no bundling)
#   - esbuild in watch mode: pages/** (account of the leaderboard, the only bundled part) is bundled to build/ on every change
#   - static server (server.js) on the port NODE_API_PORT from .env
#
# Usage (from any directory):
#
#   /bin/bash dev.sh            (or: xx start)
#
# Ctrl+C stops everything. When tsc, esbuild or the server dies on its own, the script says which one and exits,
# instead of silently showing logs of something which doesn't work anymore.
#
# Logs of all processes go to var/log.log (recreated on every start).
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

RED=$'\033[31m'
GREEN=$'\033[32m'
RESET=$'\033[0m'

if [[ ! -d "${_DIR}/node_modules" ]]; then

  pnpm install
fi

ENV=".env"

if [[ ! -f "${ENV}" ]]; then

  echo "${0} error: file ENV=>${ENV}< doesn't exist"

  exit 1
fi

source "${ENV}"

source ".env.sh"

# only processes started by this script (see PID1, PID2, PID3, PID4 below).
# There was "kill everything what has _${FLAG} in the command line" here in the past: with the project living in
# a directory like STOPSOPA__rubiksrace it matched every process having that path in its arguments (other terminals, editor...)
function _kill {

  echo "final cleanup: kill"

  kill "${PID1}" 1> /dev/null 2> /dev/null || :

  kill "${PID2}" 1> /dev/null 2> /dev/null || :

  kill "${PID3}" 1> /dev/null 2> /dev/null || :

  kill "${PID4}" 1> /dev/null 2> /dev/null || :
}

trap _kill EXIT;

# the most common reason of "page is not loading": another dev.sh (or anything else) already sits on the port
if lsof -nP -iTCP:"${NODE_API_PORT}" -sTCP:LISTEN 1> /dev/null 2> /dev/null; then

  cat <<EEE
${RED}
${0} error: port NODE_API_PORT=>${NODE_API_PORT}< is already taken by:

$(lsof -nP -iTCP:"${NODE_API_PORT}" -sTCP:LISTEN)

stop that process (maybe another terminal with dev.sh?) and try again
${RESET}
EEE

  exit 1
fi

pnpm run preprocessor

pnpm run vendor

# the only bundled part: account of the leaderboard (pages/**). Built once here, to have the bundle before the server starts,
# then kept up to date by esbuild in watch mode (see PID4 below)
pnpm run bundle

LOGFILE="${_DIR}/var/log.log"

rm -rf "${LOGFILE}"

# src/**/*.ts -> src/**/*.js on every change (each file transpiled individually, next to the original, no bundling)
# called directly through node (not "pnpm run transpile:watch") to have PID of the real process for _kill
node node_modules/typescript/bin/tsc -p tsconfig.build.json --watch --preserveWatchOutput 1> >(/bin/bash bash/dlogger.sh " " "tsc    " >> "${LOGFILE}") 2> >(/bin/bash bash/dlogger.sh e "tsc    " >> "${LOGFILE}") &
PID1="${!}"

WAITINGMESSAGE="Watching for file changes" # this text shows at the end of first tsc compilation

cat <<EEE


  Now let's wait for tsc to spit '${WAITINGMESSAGE}' message
  if it takes too long go and inspect 
    ${LOGFILE}


EEE

while [[ "$(cat "${LOGFILE}" | grep "${WAITINGMESSAGE}")" = "" ]]
do
  sleep 1;

  echo "================================ waiting for tsc to finish transpilation ================================" 1> >(/bin/bash bash/dlogger.sh " " "server " >> "${LOGFILE}") 

  if ! kill -0 "${PID1}" 2> /dev/null; then

    cat "${LOGFILE}"

    echo "${0} error: tsc died before the first transpilation was finished, see the log above"

    exit 1
  fi
done

node server.js --flag "3_${FLAG}" 1> >(/bin/bash bash/dlogger.sh " " "server " >> "${LOGFILE}") 2> >(/bin/bash bash/dlogger.sh e "server " >> "${LOGFILE}") &
PID2="${!}"

# pages/** -> build/leaderboard.entry.bundle.js on every change (the same command as "pnpm run bundle", in watch mode).
# esbuild in watch mode stops by itself when its stdin is closed, and that is how it is stopped here: its stdin is
# a pipe which only this script holds open (descriptor 9), so esbuild ends together with this script, however it ends.
# Killing PID4 would not be enough: it is pnpm, the real esbuild is its grandchild.
# "9>&-": nobody else should hold the pipe open for writing, otherwise esbuild would never see it closed
# (for the same reason esbuild opens the pipe on its own, only for reading, instead of inheriting descriptor 9)
ESBUILDSTDIN="${_DIR}/var/esbuild.stdin"

rm -rf "${ESBUILDSTDIN}"

mkfifo "${ESBUILDSTDIN}"

exec 9<> "${ESBUILDSTDIN}"

pnpm run bundle:watch 0< "${ESBUILDSTDIN}" 9>&- 1> >(/bin/bash bash/dlogger.sh " " "esbuild" 9>&- >> "${LOGFILE}") 2> >(/bin/bash bash/dlogger.sh " " "esbuild" 9>&- >> "${LOGFILE}") &
PID4="${!}"

/bin/bash bash/proc/pid-is-running.sh "${PID1}" "tsc process" 9>&-

/bin/bash bash/proc/pid-is-running.sh "${PID2}" "server process" 9>&-

/bin/bash bash/proc/pid-is-running.sh "${PID4}" "esbuild process" 9>&-

tail -n 10000 -f "${LOGFILE}" 9>&- &
PID3="${!}"

# watchdog: tail above would happily show the log forever also when the thing which writes to it is dead
while true
do
  sleep 2 9>&-

  DEAD=""

  if ! kill -0 "${PID4}" 2> /dev/null; then

    DEAD="esbuild (bundling of pages/**, PID4=>${PID4}<)"
  fi

  if ! kill -0 "${PID1}" 2> /dev/null; then

    DEAD="tsc (transpilation of *.ts files, PID1=>${PID1}<)"
  fi

  if ! kill -0 "${PID2}" 2> /dev/null; then

    DEAD="server (server.js on port NODE_API_PORT=>${NODE_API_PORT}<, PID2=>${PID2}<)"
  fi

  if [[ "${DEAD}" != "" ]]; then

    cat <<EEE
${RED}

${0} error: ${DEAD} is not running anymore.

It was killed from outside or crashed (in the second case the reason is in the log above).
Something is not served / transpiled / bundled now, stopping everything. Start again with:

    /bin/bash dev.sh
${RESET}
EEE

    exit 1
  fi
done
