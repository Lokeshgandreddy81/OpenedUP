#!/usr/bin/env bash
# scripts/check-eval-frozen.sh
# Pre-commit and CI check guarding Chapter Extraction evaluation harness and gold test split.
# Prevents benchmark gaming and metric tampering.

set -euo pipefail

PROTECTED_DIRS=("eval" "gold/test")
UNFREEZE_TOKEN="UNFREEZE-EVAL"

echo "=== Chapter Extraction Eval Freeze Guard ==="

# If eval/FROZEN.sha256 does not exist, the evaluation suite is not yet frozen.
# Modifications during initial development (prior to freeze) are permitted.
if [ ! -f "eval/FROZEN.sha256" ]; then
    echo "Notice: eval/FROZEN.sha256 does not exist; evaluation suite is not yet frozen."
    echo "Modifications to eval/ and gold/test/ permitted during initial development."
    exit 0
fi

# Check commit message parameter (e.g. from git commit-msg hook) or env var or recent commit
COMMIT_MSG=""
if [ -n "${1:-}" ] && [ -f "$1" ]; then
    COMMIT_MSG=$(cat "$1")
elif [ -n "${COMMIT_MESSAGE:-}" ]; then
    COMMIT_MSG="$COMMIT_MESSAGE"
elif [ -n "${UNFREEZE_EVAL:-}" ]; then
    COMMIT_MSG="$UNFREEZE_TOKEN"
elif git rev-parse --verify HEAD >/dev/null 2>&1; then
    COMMIT_MSG=$(git log -1 --pretty=%B 2>/dev/null || true)
fi

# Detect modified files in protected directories
# Check both staged (--cached) and unstaged against HEAD
CHANGED_PROTECTED=()

# Gather files changed in index or working tree
CHANGED_FILES=$(git diff --name-only HEAD 2>/dev/null || git status --porcelain | awk '{print $2}')

for file in $CHANGED_FILES; do
    for dir in "${PROTECTED_DIRS[@]}"; do
        if [[ "$file" == "$dir"/* ]] || [[ "$file" == "$dir" ]]; then
            # Ignore eval/FROZEN.sha256 if the freeze command itself is updating it
            if [ "$file" != "eval/FROZEN.sha256" ]; then
                CHANGED_PROTECTED+=("$file")
            fi
        fi
    done
done

# If protected files were modified
if [ ${#CHANGED_PROTECTED[@]} -gt 0 ]; then
    # Check if UNFREEZE-EVAL token is present
    if echo "$COMMIT_MSG" | grep -q "$UNFREEZE_TOKEN"; then
        echo "Authorization confirmed: '$UNFREEZE_TOKEN' detected."
        echo "Modifications permitted to protected paths:"
        for f in "${CHANGED_PROTECTED[@]}"; do
            echo "  - $f"
        done
        exit 0
    fi

    # Check branch description if available
    BRANCH=$(git branch --show-current 2>/dev/null || true)
    BRANCH_DESC=""
    if [ -n "$BRANCH" ]; then
        BRANCH_DESC=$(git config "branch.${BRANCH}.description" 2>/dev/null || true)
    fi

    if echo "$BRANCH_DESC" | grep -q "$UNFREEZE_TOKEN"; then
        echo "Authorization confirmed: '$UNFREEZE_TOKEN' found in branch description."
        exit 0
    fi

    echo ""
    echo "================================================================================"
    echo "ERROR: Protected eval files modified without explicit unfreeze token!"
    echo "================================================================================"
    echo "The evaluation harness (eval/) and gold test labels (gold/test/) are frozen"
    echo "to prevent metric drift, target gaming, and test-set contamination."
    echo ""
    echo "Modified protected file(s):"
    for f in "${CHANGED_PROTECTED[@]}"; do
        echo "  - $f"
    done
    echo ""
    echo "To legitimately modify eval harness or test labels, you must:"
    echo "  1. Include the literal token '$UNFREEZE_TOKEN' in your commit message, OR"
    echo "  2. Set UNFREEZE_EVAL=1 in the environment, OR"
    echo "  3. Add '$UNFREEZE_TOKEN' to your git branch description."
    echo "================================================================================"
    exit 1
fi

echo "Check passed: No protected evaluation files modified."
exit 0
