# Push to GitHub

This folder is a git repo with the full history. Pick one way.

## A. GitHub CLI (fastest)

```powershell
cd <this folder>
gh auth login                      # once, with your own account
gh repo create ledgerline --private --source . --push
```

## B. Plain git

1. Create an empty repo named `ledgerline` on github.com (no README).
2. Then:

```powershell
git remote add origin https://github.com/<your-user>/ledgerline.git
git push -u origin main
```

## Make yourself the commit author (optional)

```powershell
git config user.name "Your Name"
git config user.email "you@example.com"
git commit --amend --reset-author --no-edit
```

Make the repo public when you want it on your resume: GitHub → Settings → Change visibility.
