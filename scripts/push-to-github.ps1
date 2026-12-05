param(
  [Parameter(Mandatory = $false)]
  [string]$RepoUrl
)

$ErrorActionPreference = "Stop"

Write-Host "== Maati Ka Sweets & Snacks — GitHub Push Script ==" -ForegroundColor Yellow

if (-not $RepoUrl) {
  $RepoUrl = Read-Host "Enter your empty GitHub repo URL (e.g. https://github.com/<username>/maati-ka-sweets.git)"
}

if (-not $RepoUrl) {
  Write-Error "Repository URL is required."
  exit 1
}

git add .
$status = git status --porcelain
if ($status) {
  git commit -m "Update Maati Ka deployment config"
}

git branch -M main

$existingRemote = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $existingRemote) {
  git remote set-url origin $RepoUrl
} else {
  git remote add origin $RepoUrl
}

Write-Host "Pushing main branch to $RepoUrl..." -ForegroundColor Cyan
git push -u origin main

Write-Host "Push complete! Now follow docs/DEPLOYMENT.md for Render & Vercel." -ForegroundColor Green
