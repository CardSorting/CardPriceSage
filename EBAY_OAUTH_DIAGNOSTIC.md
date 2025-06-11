# eBay OAuth Diagnostic - PlayMoreTCG

## Error Analysis: "unauthorized_client"

The error indicates one of these issues:

### 1. Client ID/Secret Mismatch
- App ID in code: `WilliamC-PlayMore-PRD-f47259a7e-e4c9015a` 
- Client secret from environment: Available but may not match portal

### 2. Redirect URI Mismatch  
- Code expects: `https://playmoretcg.com/api/ebay/oauth/callback`
- Portal may have different URL configured

### 3. RuName Configuration Issue
- Current RuName: `William_Cruz-WilliamC-PlayMo-yxrxvoyap`
- May need exact redirect URI as RuName

## Required eBay Developer Portal Updates

### OAuth Sign-in Settings
1. **Delete existing RuName**
2. **Add new RuName**: `https://playmoretcg.com/api/ebay/oauth/callback`
3. **Display Title**: `PlayMoreTCG OAuth`
4. **Auth Accepted URL**: `https://playmoretcg.com/api/ebay/oauth/callback`
5. **Auth Declined URL**: `https://playmoretcg.com/?error=ebay_auth_declined`

### Verification Steps
1. Ensure OAuth is enabled for the application
2. Verify the client secret matches the one in environment
3. Confirm all URLs use HTTPS and exact domain match
4. Save and wait 5-10 minutes for eBay to propagate changes

## Testing Commands

Test the OAuth flow with these URLs:

**Authorization URL:**
```
https://auth.ebay.com/oauth2/authorize?client_id=WilliamC-PlayMore-PRD-f47259a7e-e4c9015a&response_type=code&redirect_uri=https://playmoretcg.com/api/ebay/oauth/callback&scope=https://api.ebay.com/oauth/api_scope
```

**Expected Flow:**
1. User clicks "Connect to eBay" → Redirects to eBay
2. User authorizes → eBay redirects to callback with code
3. System exchanges code for tokens → Success

## Common Solutions

### If still getting "unauthorized_client":
1. **Check App Status**: Ensure app is approved and active
2. **Verify Environment**: Confirm using production (not sandbox) endpoints  
3. **RuName Format**: Must exactly match redirect URI
4. **Wait Period**: eBay changes take 5-10 minutes to propagate

### Alternative RuName Setup:
If current format fails, try:
- RuName: `https://playmoretcg.com/api/ebay/oauth/callback`
- Display Title: `PlayMoreTCG`

This should resolve the OAuth authentication issue.