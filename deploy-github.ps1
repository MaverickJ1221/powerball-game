# PowerShell deployment script for PowerBall GitHub Pages
# Run from the powerball directory: .\deploy-github.ps1

param(
    [string]$GitUsername = "",
    [string]$GitEmail = "",
    [string]$RepoName = "powerball-game",
    [string]$GitHubUsername = ""
)

# Function to print section headers
function Write-Header {
    param([string]$Text)
    Write-Host "`n========================================" -ForegroundColor Cyan
    Write-Host $Text -ForegroundColor Cyan
    Write-Host "========================================`n" -ForegroundColor Cyan
}

# Function to print status messages
function Write-Status {
    param([string]$Text)
    Write-Host "✓ $Text" -ForegroundColor Green
}

function Write-Error-Custom {
    param([string]$Text)
    Write-Host "✗ $Text" -ForegroundColor Red
}

function Write-Info {
    param([string]$Text)
    Write-Host "→ $Text" -ForegroundColor Yellow
}

# Check if git is installed
Write-Header "Checking Prerequisites"
try {
    git --version | Out-Null
    Write-Status "Git is installed"
} catch {
    Write-Error-Custom "Git is not installed. Please install Git from https://git-scm.com/download/win"
    exit 1
}

# Prompt for GitHub username if not provided
if (-not $GitHubUsername) {
    Write-Info "Enter your GitHub username (the part of your profile URL after github.com/)"
    $GitHubUsername = Read-Host "GitHub Username"
    if (-not $GitHubUsername) {
        Write-Error-Custom "GitHub username is required"
        exit 1
    }
}

# Prompt for git user config if not provided
if (-not $GitUsername) {
    Write-Info "Enter your name for git commits (e.g., 'John Doe')"
    $GitUsername = Read-Host "Name"
}

if (-not $GitEmail) {
    Write-Info "Enter your email for git commits (e.g., 'john@example.com')"
    $GitEmail = Read-Host "Email"
}

# Configure git globally (if not already configured)
Write-Header "Configuring Git"
git config --global user.name $GitUsername | Out-Null
git config --global user.email $GitEmail | Out-Null
Write-Status "Git configured with name: $GitUsername, email: $GitEmail"

# Initialize git repo if not already initialized
Write-Header "Initializing Repository"
if (-not (Test-Path .git)) {
    git init
    Write-Status "Git repository initialized"
} else {
    Write-Status "Git repository already exists, skipping init"
}

# Remove old remote if it exists (for re-runs)
$remoteExists = git remote get-url origin 2>$null
if ($remoteExists) {
    Write-Info "Removing existing remote origin"
    git remote remove origin
}

# Add GitHub remote
$repoUrl = "https://github.com/$GitHubUsername/$RepoName.git"
Write-Header "Adding GitHub Remote"
Write-Info "Repository URL: $repoUrl"
git remote add origin $repoUrl
Write-Status "Remote origin added"

# Check if there are any commits
$commitCount = (git rev-list --count HEAD 2>$null) -as [int]
if ($commitCount -eq 0) {
    Write-Header "Creating Initial Commit"
    git add .
    $stagedFiles = (git diff --cached --name-only | Measure-Object -Line).Lines
    Write-Info "Staging $stagedFiles files"
    git commit -m "Initial commit: PowerBall basketball game" | Out-Null
    Write-Status "Initial commit created"
} else {
    Write-Header "Updating Repository"
    Write-Info "Repository already has commits, checking for changes..."

    $hasChanges = (git status --porcelain | Measure-Object -Line).Lines -gt 0
    if ($hasChanges) {
        git add .
        $stagedFiles = (git diff --cached --name-only | Measure-Object -Line).Lines
        Write-Info "Staging $stagedFiles changed files"
        git commit -m "Update: PowerBall game files" | Out-Null
        Write-Status "Changes committed"
    } else {
        Write-Status "No changes to commit"
    }
}

# Get current branch
$branch = (git rev-parse --abbrev-ref HEAD).Trim()
Write-Header "Pushing to GitHub"
Write-Info "Pushing branch '$branch' to origin..."

git push -u origin $branch
if ($LASTEXITCODE -eq 0) {
    Write-Status "Successfully pushed to GitHub"
} else {
    Write-Error-Custom "Push failed. Make sure:"
    Write-Info "  1. Repository '$RepoName' exists on GitHub (create at github.com/new if needed)"
    Write-Info "  2. You have push access to the repository"
    Write-Info "  3. You're signed in to GitHub (use 'git credential' to manage credentials)"
    exit 1
}

# Enable GitHub Pages
Write-Header "Configuring GitHub Pages"
Write-Info "To enable GitHub Pages:"
Write-Info "  1. Go to: https://github.com/$GitHubUsername/$RepoName/settings/pages"
Write-Info "  2. Under 'Source', select 'Deploy from a branch'"
Write-Info "  3. Select branch: 'main' (or 'master')"
Write-Info "  4. Select folder: '/ (root)'"
Write-Info "  5. Click 'Save'"
Write-Info ""
Write-Info "Your game will be available at: https://$GitHubUsername.github.io/$RepoName/"

Write-Header "Deployment Summary"
Write-Status "Repository initialized and pushed to GitHub"
Write-Status "Repository URL: $repoUrl"
Write-Status "Game will be available at: https://$GitHubUsername.github.io/$RepoName/ (after Pages is enabled)"
Write-Info "Next: Enable GitHub Pages by visiting the settings link above"
Write-Info ""
Write-Info "To make future updates:"
Write-Info "  1. Make changes to your files"
Write-Info "  2. Run: git add ."
Write-Info "  3. Run: git commit -m 'Your message'"
Write-Info "  4. Run: git push"
Write-Info ""
Write-Status "Deployment script complete!"
