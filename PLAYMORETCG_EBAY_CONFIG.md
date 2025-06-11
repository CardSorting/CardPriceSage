# PlayMoreTCG eBay Compliance Configuration

## Exact Values for eBay Developer Portal

### Marketplace Account Deletion Settings

**Email to notify if marketplace account deletion notification endpoint is down:**
```
willcruzanswers@gmail.com
```

**Marketplace account deletion notification endpoint:**
```
https://playmoretcg.com/api/ebay/webhook/deletion
```

**Verification token:**
```
PlayMore_TCG_2024_Verification_Token_12345
```

## Configuration Steps

1. **In eBay Developer Portal**, enter the exact values above
2. **In your compliance dashboard** (`https://playmoretcg.com/ebay-compliance`), configure:
   - App ID: `WilliamC-PlayMore-PRD-f47259a7e-e4c9015a` (pre-filled)
   - Endpoint URL: `https://playmoretcg.com/api/ebay/webhook/deletion` (auto-generated)
   - Verification Token: `PlayMore_TCG_2024_Verification_Token_12345`
   - Alert Email: `willcruzanswers@gmail.com`

3. **Save both configurations**

## Verification Process

After saving in eBay Developer Portal:
1. eBay sends challenge to: `https://playmoretcg.com/api/ebay/webhook/challenge?challenge_code=XXXXX`
2. Your system responds with SHA-256 hash
3. Status changes from "Non Compliant" to "Compliant"

## OAuth Configuration

Based on your eBay Developer Portal settings, configure these URLs:

**RuName (eBay Redirect URL name):**
```
William_Cruz-WilliamC-PlayMo-yxrxvoyap
```

**Auth Accepted URL:**
```
https://playmoretcg.com/api/ebay/oauth/callback
```

**Auth Declined URL:**
```
https://playmoretcg.com/?error=ebay_auth_declined
```

**OAuth Authorization URL:**
```
https://auth.ebay.com/oauth2/authorize?client_id=WilliamC-PlayMore-PRD-f47259a7e-e4c9015a&response_type=code&redirect_uri=https://playmoretcg.com/api/ebay/oauth/callback&scope=https://api.ebay.com/oauth/api_scope https://api.ebay.com/oauth/api_scope/sell.marketing.readonly https://api.ebay.com/oauth/api_scope/sell.marketing https://api.ebay.com/oauth/api_scope/sell.inventory.readonly https://api.ebay.com/oauth/api_scope/sell.inventory https://api.ebay.com/oauth/api_scope/sell.account.readonly https://api.ebay.com/oauth/api_scope/sell.account
```

This enables listing synchronization between eBay and PlayMoreTCG.