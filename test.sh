
exec 3<> /dev/null
function red {
    printf "\e[91m$1\e[0m\n"
}
function green {
    printf "\e[32m$1\e[0m\n"
}

if [ "$1" = "--help" ]; then

cat << EOF

    Unit tests are executed by node itself (node:test), straight from *.test.ts files (no transpilation needed)

    /bin/bash $0 --help
    /bin/bash $0                                ## all tests: src/**/*.test.ts
    /bin/bash $0 --watch                        ## run tests again on every change
    /bin/bash $0 src/libs/compare.test.ts       ## will run one test file
    /bin/bash $0 --test-name-pattern='equal'    ## this will run only tests matching the provided string

EOF

    exit 0
fi

set -e

export NODE_OPTIONS=""

# if no file was given (only flags or nothing) then run all tests
FILES="src/**/*.test.ts"

for arg in "$@"; do
  case "${arg}" in
    -*) ;;
    *) FILES="" ;;
  esac
done

TEST="node --test $@ ${FILES}"

{ green "\n\n    executing tests:\n        $TEST\n\n"; } 2>&3

set +e

node --test "$@" ${FILES}

STATUS=$?

if [ "$STATUS" = "0" ]; then

    { green "\n    Tests passed\n"; } 2>&3
else

    { red "\n    Tests crashed\n"; } 2>&3

    exit $STATUS
fi
