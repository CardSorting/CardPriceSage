# PlayMoreTCG eBay Compliance Setup Guide

## Current Status
- **App ID**: WilliamC-PlayMore-PRD-f47259a7e-e4c9015a
- **Status**: Non Compliant (Marketplace Account Deletion)
- **Environment**: Production

## Step-by-Step Setup

### 1. Access Your eBay Compliance Dashboard
Navigate to: `https://yourdomain.com/ebay-compliance`

The interface will show your current compliance status and provide configuration options.

### 2. Configure Webhook Settings

In the "Configuration" tab, you'll see:

**Pre-filled App ID**: `WilliamC-PlayMore-PRD-f47259a7e-e4c9015a`

**Required Fields to Complete**:

1. **Marketplace account deletion notification endpoint**:
   ```
   https://yourdomain.com/api/ebay/webhook/deletion
   ```

2. **Verification token** (32-80 characters, alphanumeric + _ -):
   Generate a secure token like: `PlayMore_TCG_2024_Verification_Token_12345`

3. **Email to notify if endpoint is down**:
   Your admin email for failure notifications

### 3. Enter Settings in eBay Developer Portal

Go back to your eBay Developer Portal page and enter:

**Marketplace account deletion notification endpoint**:
```
https://yourdomain.com/api/ebay/webhook/deletion
```

**Verification token**:
```
PlayMore_TCG_2024_Verification_Token_12345
```

**Email for failure notifications**:
```
your-admin-email@playmore.com
```

### 4. Verification Process

1. Click "Save" in the eBay Developer Portal
2. eBay will immediately send a challenge to:
   ```
   https://yourdomain.com/api/ebay/webhook/challenge?challenge_code=XXXXX
   ```
3. Your system will automatically respond with the correct SHA-256 hash
4. Your status will change from "Non Compliant" to "Compliant"

### 5. Test the Setup

1. In eBay Developer Portal, click "Send Test Notification"
2. Monitor your compliance dashboard to see the test notification processed
3. Verify the audit trail shows successful processing

## Technical Implementation Details

### Challenge Verification Endpoint
- **URL**: `/api/ebay/webhook/challenge`
- **Method**: GET
- **Purpose**: Verifies endpoint ownership
- **Response**: JSON with challengeResponse hash

### Deletion Notification Endpoint  
- **URL**: `/api/ebay/webhook/deletion`
- **Method**: POST
- **Purpose**: Receives deletion notifications
- **Response**: 200 OK acknowledgment

### Data Deletion Process
When a deletion notification is received:
1. User is located by eBay user ID
2. All user data is removed across all tables
3. Transaction ensures data consistency
4. Audit trail is maintained

## Monitoring and Maintenance

### Compliance Dashboard Features
- **Overview**: Real-time statistics on notifications
- **Notifications**: Detailed view of all deletion requests
- **Configuration**: Manage webhook settings

### Key Metrics
- Total notifications received
- Successfully processed deletions
- Failed processing attempts
- Current compliance status

## Production Considerations

### Domain Requirements
- Must use HTTPS for all webhook endpoints
- Endpoints must be publicly accessible
- Response time must be under 3 seconds

### Security
- Verification token validates authentic eBay requests
- All notifications are logged for audit purposes
- Error handling prevents data corruption

### Failure Recovery
- eBay retries failed notifications
- System logs all processing attempts
- Admin interface shows detailed error information

## Next Steps

1. Configure your webhook settings in the compliance dashboard
2. Enter the same settings in eBay Developer Portal
3. Save configuration and wait for challenge verification
4. Monitor the dashboard for successful activation
5. Test with eBay's test notification feature

Once complete, your PlayMoreTCG application will be fully compliant with eBay's marketplace account deletion requirements.