#!/usr/bin/env bash
# =============================================================================
#  Antigravity AI Workflow Initializer
#  Usage:
#    ./init-ai-workflow.sh [target-directory]   # scaffold a project
#    ./init-ai-workflow.sh --install            # register global 'init-ai' alias
#    ./init-ai-workflow.sh --help               # show usage
# =============================================================================

set -euo pipefail

# ── Colour codes ──────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[0;33m'
BOLD='\033[1m'
DIM='\033[2m'
NC='\033[0m'

# ── Helpers ───────────────────────────────────────────────────────────────────
print_header() {
  echo -e "${CYAN}${BOLD}"
  echo "  ╔══════════════════════════════════════════════════════════╗"
  echo "  ║         Antigravity AI Workflow Initializer              ║"
  echo "  ║         Bootstrap any project in one command             ║"
  echo "  ╚══════════════════════════════════════════════════════════╝"
  echo -e "${NC}"
}

print_step()    { echo -e "  ${BLUE}▸${NC} $1"; }
print_ok()      { echo -e "  ${GREEN}✔${NC} $1"; }
print_skip()    { echo -e "  ${YELLOW}⚠${NC}  $1 ${DIM}(skipped — already exists)${NC}"; }
print_warn()    { echo -e "  ${YELLOW}!${NC}  $1"; }
print_error()   { echo -e "  ${RED}✖${NC} $1"; }
print_section() { echo -e "\n${BOLD}$1${NC}"; }

# ── --help ────────────────────────────────────────────────────────────────────
if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  print_header
  echo -e "${BOLD}USAGE${NC}"
  echo "  init-ai-workflow.sh [target-directory]   Scaffold AI workflow into a directory"
  echo "  init-ai-workflow.sh --install            Register global 'init-ai' alias in ~/.zshrc"
  echo "  init-ai-workflow.sh --help               Show this help message"
  echo ""
  echo -e "${BOLD}EXAMPLES${NC}"
  echo "  ./scripts/init-ai-workflow.sh                  # scaffold current directory"
  echo "  ./scripts/init-ai-workflow.sh ~/projects/myapp # scaffold a specific path"
  echo "  ./scripts/init-ai-workflow.sh --install        # then: init-ai ~/projects/myapp"
  echo ""
  echo -e "${BOLD}WHAT GETS INSTALLED${NC}"
  echo "  .antigravity/   → 7 commands, 2 skills, 5 templates, plans dir"
  echo "  reference/      → api.md, architecture.md, database.md, testing.md"
  echo "  ANTIGRAVITY.md  → project constitution (AI rules file)"
  echo "  PRD.md          → product requirements document starter"
  exit 0
fi

# ── --install: register global alias ─────────────────────────────────────────
if [[ "${1:-}" == "--install" ]]; then
  print_header
  SCRIPT_ABS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/init-ai-workflow.sh"
  ZSHRC="$HOME/.zshrc"
  BASHRC="$HOME/.bashrc"

  ALIAS_LINE="alias init-ai='\"$SCRIPT_ABS\"'"

  _install_to() {
    local rcfile="$1"
    if [[ -f "$rcfile" ]]; then
      # Remove old alias lines to avoid duplication
      sed -i '' '/alias init-ai=/d' "$rcfile" 2>/dev/null || sed -i '/alias init-ai=/d' "$rcfile" 2>/dev/null
      echo "" >> "$rcfile"
      echo "# Antigravity AI Workflow — global init command" >> "$rcfile"
      echo "$ALIAS_LINE" >> "$rcfile"
      print_ok "Installed 'init-ai' alias into ${rcfile}"
    fi
  }

  _install_to "$ZSHRC"
  [[ -f "$BASHRC" ]] && _install_to "$BASHRC"

  echo ""
  print_warn "Reload your shell to activate: ${CYAN}source ~/.zshrc${NC}"
  echo ""
  echo -e "  ${DIM}After reload, you can run:${NC}"
  echo -e "  ${CYAN}init-ai /path/to/any/project${NC}"
  exit 0
fi

# ── Main scaffold ─────────────────────────────────────────────────────────────
print_header

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Validate source: must be the Vault repo
if [[ ! -d "$SOURCE_ROOT/.antigravity" ]]; then
  print_error "Cannot find .antigravity/ in source root: $SOURCE_ROOT"
  print_error "This script must be run from within the Vault repository."
  exit 1
fi

# Target directory
TARGET_DIR="${1:-$(pwd)}"
if [[ ! -d "$TARGET_DIR" ]]; then
  print_warn "Target does not exist — creating: $TARGET_DIR"
  mkdir -p "$TARGET_DIR"
fi
TARGET_DIR="$(cd "$TARGET_DIR" && pwd)"

echo -e "  ${DIM}Source:${NC} $SOURCE_ROOT"
echo -e "  ${DIM}Target:${NC} ${BOLD}$TARGET_DIR${NC}"

# ── Greenfield vs Brownfield detection ────────────────────────────────────────
non_hidden_count=$(find "$TARGET_DIR" -maxdepth 1 ! -name '.*' ! -path "$TARGET_DIR" | wc -l | tr -d ' ')
if [[ "$non_hidden_count" -gt 0 ]]; then
  MODE="brownfield"
  echo -e "\n  ${YELLOW}${BOLD}[Brownfield Mode]${NC} Overlaying AI-native workflow on an existing codebase."
else
  MODE="greenfield"
  echo -e "\n  ${GREEN}${BOLD}[Greenfield Mode]${NC} Initializing a fresh AI-native workspace."
fi

# ── 1. .antigravity/ directory ────────────────────────────────────────────────
print_section "1/4  Installing .antigravity/ workspace"

_safe_copy() {
  local src="$1"
  local dst="$2"
  local label="$3"
  mkdir -p "$(dirname "$dst")"
  if [[ -f "$src" ]]; then
    cp "$src" "$dst"
    print_ok "$label"
  else
    print_warn "Source not found: $src (skipping $label)"
  fi
}

# Core config
_safe_copy "$SOURCE_ROOT/.antigravity/README.md"              "$TARGET_DIR/.antigravity/README.md"              ".antigravity/README.md"
_safe_copy "$SOURCE_ROOT/.antigravity/ANTIGRAVITY-template.md" "$TARGET_DIR/.antigravity/ANTIGRAVITY-template.md" ".antigravity/ANTIGRAVITY-template.md"

# Commands
for cmd in prime create-rules create-prd plan-feature execute commit init-workspace; do
  _safe_copy "$SOURCE_ROOT/.antigravity/commands/${cmd}.md" \
             "$TARGET_DIR/.antigravity/commands/${cmd}.md" \
             ".antigravity/commands/${cmd}.md"
done

# Skills
_safe_copy "$SOURCE_ROOT/.antigravity/skills/agent-browser/SKILL.md" \
           "$TARGET_DIR/.antigravity/skills/agent-browser/SKILL.md" \
           ".antigravity/skills/agent-browser/SKILL.md"
_safe_copy "$SOURCE_ROOT/.antigravity/skills/e2e-test/SKILL.md" \
           "$TARGET_DIR/.antigravity/skills/e2e-test/SKILL.md" \
           ".antigravity/skills/e2e-test/SKILL.md"

# Templates
_safe_copy "$SOURCE_ROOT/.antigravity/templates/PRD-template.md" \
           "$TARGET_DIR/.antigravity/templates/PRD-template.md" \
           ".antigravity/templates/PRD-template.md"

for spec in api architecture database testing; do
  _safe_copy "$SOURCE_ROOT/.antigravity/templates/reference/${spec}-template.md" \
             "$TARGET_DIR/.antigravity/templates/reference/${spec}-template.md" \
             ".antigravity/templates/reference/${spec}-template.md"
done

# Plans directory (empty — ready for future plans)
mkdir -p "$TARGET_DIR/.antigravity/plans"
print_ok ".antigravity/plans/ (ready for implementation plans)"

# ── 2. reference/ spec files ──────────────────────────────────────────────────
print_section "2/4  Setting up reference/ specifications"
mkdir -p "$TARGET_DIR/reference"
for spec in api architecture database testing; do
  DST="$TARGET_DIR/reference/${spec}.md"
  SRC="$SOURCE_ROOT/.antigravity/templates/reference/${spec}-template.md"
  if [[ -f "$DST" ]]; then
    print_skip "reference/${spec}.md"
  else
    _safe_copy "$SRC" "$DST" "reference/${spec}.md"
  fi
done

# ── 3. ANTIGRAVITY.md ─────────────────────────────────────────────────────────
print_section "3/4  Installing ANTIGRAVITY.md (project constitution)"
DST="$TARGET_DIR/ANTIGRAVITY.md"
if [[ -f "$DST" ]]; then
  print_skip "ANTIGRAVITY.md"
else
  _safe_copy "$SOURCE_ROOT/.antigravity/ANTIGRAVITY-template.md" "$DST" "ANTIGRAVITY.md"
fi

# ── 4. PRD.md ─────────────────────────────────────────────────────────────────
print_section "4/4  Installing PRD.md (product requirements starter)"
DST="$TARGET_DIR/PRD.md"
if [[ -f "$DST" ]]; then
  print_skip "PRD.md"
else
  _safe_copy "$SOURCE_ROOT/.antigravity/templates/PRD-template.md" "$DST" "PRD.md"
fi

# ── Completion report ─────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}${BOLD}"
echo "  ╔══════════════════════════════════════════════════════════╗"
echo "  ║          ✔  AI Workflow Setup Complete!                   ║"
echo "  ╚══════════════════════════════════════════════════════════╝"
echo -e "${NC}"

if [[ "$MODE" == "greenfield" ]]; then
  echo -e "${BOLD}  🟢 Greenfield — Next Steps:${NC}"
  echo ""
  echo "  1. Open ${BOLD}$TARGET_DIR${NC} as your workspace in Antigravity."
  echo "  2. Define your product in ${CYAN}PRD.md${NC} (or ask Antigravity to help)."
  echo "  3. Fill ${CYAN}ANTIGRAVITY.md${NC} with your tech stack and conventions."
  echo "  4. Prime the agent: ${DIM}\"Prime yourself using .antigravity/commands/prime.md\"${NC}"
  echo "  5. Plan your first feature: ${DIM}\"Plan [Feature] using .antigravity/commands/plan-feature.md\"${NC}"
else
  echo -e "${BOLD}  🟡 Brownfield — Next Steps:${NC}"
  echo ""
  echo "  1. Open ${BOLD}$TARGET_DIR${NC} as your workspace in Antigravity."
  echo "  2. Auto-generate project rules:"
  echo "     ${DIM}\"Analyze the codebase and generate rules using .antigravity/commands/create-rules.md\"${NC}"
  echo "  3. Fill ${CYAN}reference/*.md${NC} with your existing API, DB, and architecture docs."
  echo "  4. Prime the agent: ${DIM}\"Prime yourself using .antigravity/commands/prime.md\"${NC}"
  echo "  5. Plan new features using: ${CYAN}.antigravity/commands/plan-feature.md${NC}"
fi

echo ""
echo -e "  ${DIM}Install global 'init-ai' command: ${CYAN}bash $SCRIPT_DIR/init-ai-workflow.sh --install${NC}"
echo ""
