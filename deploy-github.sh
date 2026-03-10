#!/bin/bash

# Bash deployment script for PowerBall GitHub Pages
# Run from the powerball directory: bash deploy-github.sh
# Or make executable first: chmod +x deploy-github.sh
# Then run: ./deploy-github.sh

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Function to print section headers
print_header() {
    echo ""
    echo -e "${CYAN}========================================${NC}"
    echo -e "${CYAN}$1${NC}"
    echo -e "${CYAN}========================================${NC}"
    echo ""
}

# Function to print status messages
print_status() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}→ $1${NC}"
}

# Parse command line arguments or prompt for them
GIT_USERNAME="$1"
GIT_EMAIL="$2"
REPO_NAME="${3:-powerball-game}"
GITHUB_USERNAME="$4"

# Check if git is installed
print_header "Checking Prerequisites"
if command -v git &> /dev/null; then
    git --version
    print_status "Git is installed"
else
    print_error "Git is not installed. Please install Git first"
    echo "On Ubuntu/Debian: sudo apt-get install git"
    echo "On macOS: brew install git"
    exit 1
fi

# Prompt for GitHub username if not provided
if [ -z "$GITHUB_USERNAME" ]; then
    print_info "Enter your GitHub username (the part of your profile URL after github.com/)"
    read -p "GitHub Username: " GITHUB_USERNAME
    if [ -z "$GITHUB_USERNAME" ]; then
        print_error "GitHub username is required"
        exit 1
    fi
fi

# Prompt for git user config if not provided
if [ -z "$GIT_USERNAME" ]; then
    print_info "Enter your name for git commits (e.g., 'John Doe')"
    read -p "Name: " GIT_USERNAME
fi

if [ -z "$GIT_EMAIL" ]; then
    print_info "Enter your email for git commits (e.g., 'john@example.com')"
    read -p "Email: " GIT_EMAIL
fi

# Configure git globally (if not already configured)
print_header "Configuring Git"
git config --global user.name "$GIT_USERNAME"
git config --global user.email "$GIT_EMAIL"
print_status "Git configured with name: $GIT_USERNAME, email: $GIT_EMAIL"

# Initialize git repo if not already initialized
print_header "Initializing Repository"
if [ ! -d .git ]; then
    git init
    print_status "Git repository initialized"
else
    print_status "Git repository already exists, skipping init"
fi

# Remove old remote if it exists (for re-runs)
if git remote get-url origin &> /dev/null; then
    print_info "Removing existing remote origin"
    git remote remove origin
fi

# Add GitHub remote
REPO_URL="https://github.com/$GITHUB_USERNAME/$REPO_NAME.git"
print_header "Adding GitHub Remote"
print_info "Repository URL: $REPO_URL"
git remote add origin "$REPO_URL"
print_status "Remote origin added"

# Check if there are any commits
COMMIT_COUNT=$(git rev-list --count HEAD 2>/dev/null || echo "0")
if [ "$COMMIT_COUNT" = "0" ]; then
    print_header "Creating Initial Commit"
    git add .
    STAGED_FILES=$(git diff --cached --name-only | wc -l)
    print_info "Staging $STAGED_FILES files"
    git commit -m "Initial commit: PowerBall basketball game" > /dev/null 2>&1
    print_status "Initial commit created"
else
    print_header "Updating Repository"
    print_info "Repository already has commits, checking for changes..."

    if git diff-index --quiet HEAD -- ; then
        print_status "No changes to commit"
    else
        git add .
        STAGED_FILES=$(git diff --cached --name-only | wc -l)
        print_info "Staging $STAGED_FILES changed files"
        git commit -m "Update: PowerBall game files" > /dev/null 2>&1
        print_status "Changes committed"
    fi
fi

# Get current branch
BRANCH=$(git rev-parse --abbrev-ref HEAD)
print_header "Pushing to GitHub"
print_info "Pushing branch '$BRANCH' to origin..."

if git push -u origin "$BRANCH"; then
    print_status "Successfully pushed to GitHub"
else
    print_error "Push failed. Make sure:"
    print_info "  1. Repository '$REPO_NAME' exists on GitHub (create at github.com/new if needed)"
    print_info "  2. You have push access to the repository"
    print_info "  3. You have SSH keys set up (or use: git config credential.helper store)"
    exit 1
fi

# Enable GitHub Pages
print_header "Configuring GitHub Pages"
print_info "To enable GitHub Pages:"
print_info "  1. Go to: https://github.com/$GITHUB_USERNAME/$REPO_NAME/settings/pages"
print_info "  2. Under 'Source', select 'Deploy from a branch'"
print_info "  3. Select branch: 'main' (or 'master')"
print_info "  4. Select folder: '/ (root)'"
print_info "  5. Click 'Save'"
print_info ""
print_info "Your game will be available at: https://$GITHUB_USERNAME.github.io/$REPO_NAME/"

print_header "Deployment Summary"
print_status "Repository initialized and pushed to GitHub"
print_status "Repository URL: $REPO_URL"
print_status "Game will be available at: https://$GITHUB_USERNAME.github.io/$REPO_NAME/ (after Pages is enabled)"
print_info "Next: Enable GitHub Pages by visiting the settings link above"
echo ""
print_info "To make future updates:"
print_info "  1. Make changes to your files"
print_info "  2. Run: git add ."
print_info "  3. Run: git commit -m 'Your message'"
print_info "  4. Run: git push"
echo ""
print_status "Deployment script complete!"
