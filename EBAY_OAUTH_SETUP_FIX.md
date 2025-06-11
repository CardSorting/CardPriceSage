# eBay OAuth Configuration Fix for PlayMoreTCG

## Current Issues Identified

1. **Environment Mismatch**: You have production App ID but sandbox OAuth configuration
2. **Invalid RuName**: Using `William_Cruz-WilliamC-PlayMo-tpimnomk` as identifier instead of callback URL
3. **Missing Production Configuration**: Need proper production OAuth setup

## Required eBay Developer Portal Changes

### 1. Production OAuth Setup
Go to your eBay Developer Portal for **Production** environment:

**App ID**: `WilliamC-PlayMore-PRD-f47259a7e-e4c9015a`

### 2. Configure Redirect URLs Properly

**Current (Incorrect)**:
- RuName: `William_Cruz-WilliamC-PlayMo-tpimnomk`

**Required (Correct)**:
- RuName: `https://yourdomain.com/api/ebay/callback`
- Display Title: `PlayMoreTCG OAuth Callback`

### 3. Add Required OAuth Scopes

Ensure these scopes are enabled:
```
https://api.ebay.com/oauth/api_scope
https://api.ebay.com/oauth/api_scope/sell.inventory.readonly
https://api.ebay.com/oauth/api_scope/sell.inventory
https://api.ebay.com/oauth/api_scope/sell.account.readonly
https://api.ebay.com/oauth/api_scope/sell.account
https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly
https://api.ebay.com/oauth/api_scope/sell.fulfillment
https://api.ebay.com/oauth/api_scope/sell.item
https://api.ebay.com/oauth/api_scope/commerce.identity.readonly
```

## Environment Variables Setup

Add these to your production environment:

```env
# eBay Production Configuration
EBAY_CLIENT_ID=WilliamC-PlayMore-PRD-f47259a7e-e4c9015a
EBAY_CLIENT_SECRET=your_production_client_secret
EBAY_REDIRECT_URI=https://yourdomain.com/api/ebay/callback
EBAY_RU_NAME=https://yourdomain.com/api/ebay/callback
EBAY_ENVIRONMENT=production
```

## Step-by-Step Fix Process

### Step 1: Update eBay Developer Portal
1. Go to eBay Developer Portal → Your App → User Tokens (eBay Sign-in)
2. Delete the current sandbox RuName entry
3. Add new RuName: `https://yourdomain.com/api/ebay/callback`
4. Set Display Title: `PlayMoreTCG OAuth Callback`
5. Ensure OAuth is enabled
6. Save configuration

### Step 2: Update Environment Configuration
Set the environment variables listed above in your production deployment.

### Step 3: Test OAuth Flow
1. Navigate to your eBay integration page
2. Click "Connect to eBay"
3. Verify it redirects to production eBay OAuth (not sandbox)
4. Complete authorization and verify callback works

## Compliance Configuration

For marketplace account deletion notifications, use these URLs:

**Challenge Endpoint**:
```
https://yourdomain.com/api/ebay/webhook/challenge
```

**Deletion Notification Endpoint**:
```
https://yourdomain.com/api/ebay/webhook/deletion
```

## Production OAuth URLs

**Authorization URL**:
```
https://auth.ebay.com/oauth2/authorize?client_id=WilliamC-PlayMore-PRD-f47259a7e-e4c9015a&response_type=code&redirect_uri=https://yourdomain.com/api/ebay/callback&scope=...
```

**Token Exchange URL**:
```
https://api.ebay.com/identity/v1/oauth2/token
```

## Security Notes

1. **HTTPS Required**: All callback URLs must use HTTPS
2. **Domain Validation**: eBay validates the domain matches your registered callback
3. **State Parameter**: Always validate the state parameter to prevent CSRF attacks
4. **Token Security**: Store tokens encrypted in your database

This configuration will resolve the OAuth setup issues and make your eBay integration work correctly in production.