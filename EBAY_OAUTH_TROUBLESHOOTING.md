# eBay OAuth Troubleshooting Guide - PlayMoreTCG

## Current Error: "unauthorized_client"

This error occurs when eBay's OAuth server cannot authenticate your application. Common causes and solutions:

## Root Cause Analysis

### 1. RuName Configuration Issue
**Problem**: eBay requires exact RuName match with redirect URI
**Current Setup**: RuName `William_Cruz-WilliamC-PlayMo-yxrxvoyap` 
**Required Setup**: RuName must be `https://playmoretcg.com/api/ebay/oauth/callback`

### 2. Required eBay Developer Portal Changes

#### Step 1: Update OAuth Settings
1. Log into eBay Developer Portal
2. Navigate to Your App → User Tokens (eBay Sign-in)
3. **Delete** existing RuName: `William_Cruz-WilliamC-PlayMo-yxrxvoyap`
4. **Add new RuName**: `https://playmoretcg.com/api/ebay/oauth/callback`
5. **Display Title**: `PlayMoreTCG OAuth`
6. **Accept URL**: `https://playmoretcg.com/api/ebay/oauth/callback`
7. **Decline URL**: `https://playmoretcg.com/?error=ebay_auth_declined`
8. **Save** and wait 5-10 minutes for propagation

#### Step 2: Verify Application Status
- Ensure app status is "Approved" and "Active"
- Confirm OAuth scope permissions are enabled
- Verify production environment (not sandbox)

## Testing Commands

### Test OAuth URL Generation
```bash
# Should generate proper eBay authorization URL
curl -H "Authorization: Bearer valid_token" \
  https://playmoretcg.com/api/ebay/auth-url
```

### Manual OAuth Test
Visit this URL after portal updates:
```
https://auth.ebay.com/oauth2/authorize?client_id=WilliamC-PlayMore-PRD-f47259a7e-e4c9015a&response_type=code&redirect_uri=https://playmoretcg.com/api/ebay/oauth/callback&scope=https://api.ebay.com/oauth/api_scope
```

## Expected OAuth Flow

1. **Authorization Request**: User redirected to eBay with proper client_id and redirect_uri
2. **User Consent**: User authorizes PlayMoreTCG access to their eBay account  
3. **Authorization Code**: eBay redirects to callback with authorization code
4. **Token Exchange**: Server exchanges code for access/refresh tokens
5. **Profile Fetch**: Server retrieves user's eBay profile information
6. **Storage**: Encrypted tokens stored in database

## Environment Variables Required

```bash
EBAY_CLIENT_SECRET=your_production_client_secret
EBAY_CLIENT_ID=WilliamC-PlayMore-PRD-f47259a7e-e4c9015a  # Optional, defaults to hardcoded
EBAY_REDIRECT_URI=https://playmoretcg.com/api/ebay/oauth/callback  # Optional, defaults to hardcoded
```

## Verification Checklist

- [ ] RuName updated to exact redirect URI in eBay portal
- [ ] OAuth settings saved and propagated (wait 5-10 minutes)
- [ ] Application status is approved and active
- [ ] Client secret environment variable is correct
- [ ] All URLs use HTTPS and exact domain match
- [ ] Production environment (not sandbox) selected

## Alternative Debugging

If issues persist after portal updates:

1. **Check eBay API Status**: Verify eBay APIs are operational
2. **Test Different Browser**: Clear cache and try incognito mode
3. **Contact eBay Support**: Reference App ID `WilliamC-PlayMore-PRD-f47259a7e-e4c9015a`

The OAuth integration will work correctly once the eBay Developer Portal RuName configuration matches the application's redirect URI exactly.