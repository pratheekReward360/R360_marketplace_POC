# For AWS Deployments

When deploying to AWS, you'll need to set up your environment variables for each environment:

## Option 1: Using .env.production

For production builds, create a `.env.production` file with your production endpoints:

```
# Example for production
NEXT_PUBLIC_API_BASE_URL=https://api.your-prod-domain.com
NEXT_PUBLIC_CMS_API_URL=https://api.your-prod-domain.com/api/edge-rewards-home
# ... other variables
```

## Option 2: Setting Environment Variables in AWS Services

Depending on your AWS service:

### For Elastic Beanstalk:

- Add environment variables in the Elastic Beanstalk Console
- Or use `.ebextensions` to define variables

### For ECS:

- Define environment variables in your Task Definition

### For Lambda/Next.js on AWS Lambda:

- Set environment variables in the Lambda function configuration

### For Amplify:

- Add environment variables in the Amplify Console

## Important Security Notes

1. Never commit `.env.production` or any other sensitive files to version control
2. For tokens and API keys, use AWS Secrets Manager or Parameter Store for production
3. Only values prefixed with `NEXT_PUBLIC_` will be available in the browser
