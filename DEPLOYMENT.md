# PowerBall GitHub Pages Deployment Guide

This guide explains how to deploy PowerBall to GitHub Pages using automated scripts.

## Prerequisites

Before deploying, you need:

1. **GitHub Account** - Create one at [github.com](https://github.com) if you don't have one
2. **Git Installed** - Download from [git-scm.com](https://git-scm.com) if you don't have it
3. **GitHub Repository** - Create a new repo on GitHub (instructions below)

---

## Quick Start (Windows)

### Step 1: Create GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Repository name: `powerball-game` (or your preferred name)
3. Description: `PowerBall - Basketball Powerup Arena Game`
4. Choose "Public" (so it can be hosted on Pages)
5. Leave other options at default
6. Click "Create repository"

### Step 2: Run the Deployment Script

**Option A: Using PowerShell (Recommended for Windows)**

```powershell
# Navigate to the powerball directory
cd "C:\Users\John\OneDrive\Desktop\Claude Projects\Luke's Bball Game\powerball"

# Run the script
.\deploy-github.ps1
```

The script will prompt you for:
- GitHub username (from your profile URL: github.com/YOUR_USERNAME)
- Your name (for git commits)
- Your email (for git commits)

**Option B: Using Git Bash or Command Prompt**

```bash
cd "C:\Users\John\OneDrive\Desktop\Claude Projects\Luke's Bball Game\powerball"
bash deploy-github.sh
```

### Step 3: Enable GitHub Pages

After the script completes:

1. Go to: `https://github.com/YOUR_USERNAME/powerball-game/settings/pages`
   - Replace `YOUR_USERNAME` with your GitHub username
2. Under "Source", select "Deploy from a branch"
3. Choose branch: `main` (or `master`)
4. Choose folder: `/ (root)`
5. Click "Save"

Wait 1-2 minutes. Your game will be available at:
```
https://YOUR_USERNAME.github.io/powerball-game/
```

---

## Quick Start (Linux/Mac)

### Step 1: Create GitHub Repository

Same as above - go to [github.com/new](https://github.com/new)

### Step 2: Run the Deployment Script

```bash
# Navigate to the powerball directory
cd "path/to/powerball"

# Make script executable (first time only)
chmod +x deploy-github.sh

# Run the script
./deploy-github.sh
```

### Step 3: Enable GitHub Pages

Same as above - go to your repository settings → Pages

---

## What the Script Does

The deployment script automates these steps:

1. ✓ Checks for git installation
2. ✓ Configures git with your name and email
3. ✓ Initializes a git repository (if needed)
4. ✓ Adds your GitHub repository as the remote
5. ✓ Stages all PowerBall files
6. ✓ Creates an initial commit
7. ✓ Pushes everything to GitHub
8. ✓ Provides GitHub Pages setup instructions

---

## Manual Usage (No Script)

If you prefer to do this manually, here are the commands:

```bash
# From the powerball directory
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"

git init
git remote add origin https://github.com/YOUR_USERNAME/powerball-game.git

git add .
git commit -m "Initial commit: PowerBall basketball game"

git push -u origin main
# (If error about 'main' branch, try: git push -u origin master)
```

Then enable GitHub Pages as described above.

---

## Making Updates

After the initial deployment, updating is easy:

### Using Git Command Line

```bash
# From the powerball directory
git add .
git commit -m "Describe your changes here"
git push
```

### Using the Update Script (Coming Soon)

We can create an update script if you'd like simpler commands.

---

## Testing Your Deployment

### During setup:

```bash
# Check git configuration
git config --list

# Check remote repository
git remote -v

# Check commit history
git log --oneline
```

### After GitHub Pages is enabled:

1. Visit: `https://YOUR_USERNAME.github.io/powerball-game/`
2. Game should load (give it 1-2 minutes after enabling Pages)
3. Test gameplay:
   - Click SINGLE PLAYER → choose difficulty
   - Verify controls work (WASD movement, mouse click to shoot)
   - Try MULTIPLAYER to test networking

---

## Troubleshooting

### "Push failed" Error

**Problem:** You get an error when pushing to GitHub

**Solutions:**
1. **Create the repo first:** Make sure you created the repository on GitHub.com
2. **Check remote URL:**
   ```bash
   git remote -v
   ```
   Should show something like:
   ```
   origin  https://github.com/YOUR_USERNAME/powerball-game.git (fetch)
   origin  https://github.com/YOUR_USERNAME/powerball-game.git (push)
   ```
3. **Use correct username:** Make sure YOUR_USERNAME matches your GitHub profile URL

### "Repository not found" Error

**Problem:** GitHub says the repository doesn't exist

**Solutions:**
1. Create the repository at [github.com/new](https://github.com/new) first
2. Make sure the repository name matches in the script
3. Make sure you're logged in to GitHub

### Game Not Loading at GitHub Pages URL

**Problem:** The game is not accessible at the Pages URL

**Solutions:**
1. **Wait longer:** GitHub Pages can take 1-2 minutes to become available
2. **Check Pages is enabled:** Go to Settings → Pages and verify:
   - Source is set to "Deploy from a branch"
   - Branch is "main" or "master"
   - Folder is "/ (root)"
3. **Check for errors:** Go to Settings → Pages and look for any error messages
4. **Hard refresh:** Try Ctrl+Shift+R (or Cmd+Shift+R on Mac)

### "Failed to push" on Mac/Linux

**Problem:** Git asks for password or authentication fails

**Solutions:**
1. **Use SSH keys:** Set up SSH keys for GitHub (faster than HTTPS)
   ```bash
   ssh-keygen -t ed25519 -C "your.email@github.com"
   # Then add the public key at: github.com/settings/ssh
   ```
2. **Use Git credentials helper:**
   ```bash
   git config --global credential.helper store
   ```
   Then Git will remember your credentials

---

## Advanced: Custom Domain

If you want to use your own domain (e.g., `powerball.yoursite.com`):

1. Go to Settings → Pages
2. Under "Custom domain", enter your domain
3. Configure DNS records (instructions on GitHub)

---

## Questions?

The deployment scripts are designed to be simple and automated. If you encounter any issues:

1. Check the troubleshooting section above
2. Read the error message carefully - it usually tells you what's wrong
3. Verify each prerequisite is installed correctly

Happy deploying! 🚀
