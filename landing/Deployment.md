## Deployment of Edge Rewards Next.js project

> #### Important Note:
>
> The Edge Rewards Next.js app is deployed in Axis Bank's internal server.
> There's GitHub Actions workflow configured for build step.
> But the deployment step is completely manual and requires access to Axis Bank's internal server.

### Prerequisites

1. Env variables starting with `NEXT_PUBLIC_` must be available during build time.
2. Refer to `README.md` for important considerations related to env variables.
3. Build time env variables can be updated for GitHub Actions from `Settings > Secrets and variables > Actions > Variables`.

### Building and Copying the Build Output

1. Build the project from GitHub Actions:
   - Navigate to the Actions tab in the GitHub repository.
   - Go to `Edge Reward Nextjs Build` workflow.
   - Select `Branch` and `Environment` and click on `Run workflow`.
2. After the build completes, it needs to be copied to Axis Bank's SFTP server.
   - Navigate to `Edge_Reward_Nextjs` pipeline in Axis Jenkins.
   - Click on `Build Now`.
   - It copies the build output zip file to Axis Bank's SFTP server in `devops` folder.

### Deployment

> **`pm2` is being used to deploy and run the app**

1. Log into the server and download the zip file from SFTP to `/app/edgeReward/build` folder.
2. Run the deployment script `edge-reward.sh` to deploy the app.
   - `bash edge-reward.sh <zip-file-name>`. If zip file name is not passed, it will take the latest zip file from the build folder.
   - The script will unzip the build output to `standalone` folder and (re)start the app using `pm2` with the configuration defined in `ecosystem.config.js`.

#### Project Structure in the Server:

```
/app/edgeReward
   |-- build
       |-- zip file (copied from SFTP server)
   |-- ecosystem.config.js -> PM2 configuration file
   |-- .env -> Server side env variables
   |-- edge-reward.sh -> Script to deploy the app
   |-- logs -> PM2 logs
   |-- standalone -> Unzipped build output
```

#### `.env` file in UAT server

```dotenv
# Server side only env variables (not prefixed with NEXT_PUBLIC_)
LMS_API_BASE_URL=http://localhost:7011/lmsv2/api
LMS_API_KEY=<API_KEY>
```

### `ecosystem.config.js` file for PM2 in UAT server

> **Note**: Two instances of the app are running in UAT.

```javascript
module.exports = {
  apps: [
    {
      name: "edge-reward",
      script: "./standalone/server.js", // Next.js entry

      node_args: "--env-file=./.env",

      env: {
        NODE_ENV: "production",
        HOST: "localhost",
        PORT: 6050,
      },

      log_file: "./logs/edge-reward.log", // <-- both out + errors
      log_date_format: "YYYY-MM-DD HH:mm:ss",

      // Restart behavior
      watch: false,
      autorestart: true,
      max_restarts: 5,
    },

    {
      name: "edge-reward-2",
      script: "./standalone/server.js", // Next.js entry

      node_args: "--env-file=./.env",

      env: {
        NODE_ENV: "production",
        HOST: "localhost",
        PORT: 6051,
      },

      log_file: "./logs/edge-reward-2.log", // <-- both out + errors
      log_date_format: "YYYY-MM-DD HH:mm:ss",

      // Restart behavior
      watch: false,
      autorestart: true,
      max_restarts: 5,
    },
  ],
};
```

#### `edge-reward.sh` deployment script

```bash
#!/bin/bash
set -e  # Exit immediately if a command fails

APP_DIR="standalone"
BUILD_DIR="build"

# Check if .env file exists in working directory
if [ ! -f ".env" ]; then
  echo "❌ .env file not found in working directory. Please create it before deploying."
  exit 1
fi

echo "✅ .env file found."

# Determine zip file: use argument if provided, otherwise latest zip from build folder
if [ -n "$1" ]; then
  ZIP_FILE="$BUILD_DIR/$1"
else
  ZIP_FILE=$(ls -t "$BUILD_DIR"/*.zip 2>/dev/null | head -n 1)
  if [ -z "$ZIP_FILE" ]; then
    echo "❌ No zip file found in $BUILD_DIR/ directory."
    exit 1
  fi
  echo "ℹ️  No zip file specified. Using latest: $ZIP_FILE"
fi

# Verify zip file exists
if [ ! -f "$ZIP_FILE" ]; then
  echo "❌ Zip file not found: $ZIP_FILE"
  exit 1
fi

echo "👉 Cleaning existing $APP_DIR folder...."
rm -rf "$APP_DIR"

echo "👉 Unzipping $ZIP_FILE to $APP_DIR..."
unzip -o "$ZIP_FILE" -d "$APP_DIR" | awk '{if(NR%50==0)printf "#"} END {printf "\n"}'

echo "👉 Restarting PM2 process..."
pm2 restart ecosystem.config.js

echo "✅ Deployment completed successfully!"
```
