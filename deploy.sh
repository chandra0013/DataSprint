#!/bin/bash

# This script is used to push your codebase to a remote Git repository.
# Follow the steps below to use it.

# Step 1: Make sure you have a remote repository created on a platform like GitHub or GitLab.
# You will need the URL of that repository.

# Step 2: If you haven't initialized a Git repository in this directory yet, uncomment the next line to initialize one.
# git init

# Step 3: Replace the placeholder URL below with your actual repository URL.
# This command links your local repository to the remote one.
# If you've already configured a remote, you can skip this line.
git remote add origin https://github.com/your-username/your-repository-name.git

# Step 4: Add all your files to the staging area to be committed.
# The '.' means "all files in the current directory".
echo "Adding all files to git..."
git add .

# Step 5: Commit the files with a message.
# It's good practice to write a descriptive commit message.
echo "Committing files..."
git commit -m "feat: Initial commit of the fleet optimization dashboard"

# Step 6: Push your code to the remote repository.
# '-u' sets the upstream branch so that next time you can just run 'git push'.
# We are pushing to the 'main' branch. If your repository's default branch is 'master', replace 'main' with 'master'.
echo "Pushing code to remote repository..."
git push -u origin main

echo "✅ Code pushed successfully!"
