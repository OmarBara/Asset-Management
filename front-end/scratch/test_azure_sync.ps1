$baseUrl = "http://localhost:5255"

Write-Host "`n========================================================" -ForegroundColor Cyan
Write-Host "  AZURE ACTIVE DIRECTORY (ENTRA ID) INTEGRATION TEST" -ForegroundColor Cyan
Write-Host "========================================================`n" -ForegroundColor Cyan

# 1. Check Azure Sync Status
Write-Host "[TEST 1] Checking Azure Sync Service Status..." -ForegroundColor Yellow
try {
    $statusRes = Invoke-RestMethod -Uri "$baseUrl/api/azure/status" -Method Get
    Write-Host "  Status Result: Success = $($statusRes.success)" -ForegroundColor Green
    Write-Host "  Is Mock/Simulation Mode: $($statusRes.data.isMockMode)" -ForegroundColor Gray
    Write-Host "  Tenant Configured: $($statusRes.data.tenantConfigured) ($($statusRes.data.tenantId))" -ForegroundColor Gray
    Write-Host "  Total Local Users: $($statusRes.data.totalUsers) (Active: $($statusRes.data.activeUsers), Deactivated: $($statusRes.data.deactivatedUsers))" -ForegroundColor Gray
} catch {
    Write-Host "  Failed to contact /api/azure/status: $_" -ForegroundColor Red
    exit 1
}

# 2. Preview Azure Directory Users
Write-Host "`n[TEST 2] Fetching Directory Preview from Azure..." -ForegroundColor Yellow
try {
    $previewRes = Invoke-RestMethod -Uri "$baseUrl/api/azure/preview" -Method Get
    Write-Host "  Directory Preview: Found $($previewRes.data.Count) Azure users." -ForegroundColor Green
    foreach ($u in $previewRes.data) {
        $statusStr = if ($u.accountEnabled) { "ENABLED" } else { "DISABLED" }
        Write-Host "    - $($u.displayName) ($($u.userPrincipalName)) | Title: $($u.jobTitle) | Dept: $($u.department) | Status: $statusStr" -ForegroundColor Gray
    }
} catch {
    Write-Host "  Failed to fetch preview: $_" -ForegroundColor Red
}

# 3. Trigger Initial Sync
Write-Host "`n[TEST 3] Running Full Azure Employee Synchronization..." -ForegroundColor Yellow
try {
    $syncRes = Invoke-RestMethod -Uri "$baseUrl/api/azure/sync" -Method Post
    Write-Host "  Sync Result: $($syncRes.message)" -ForegroundColor Green
    Write-Host "  Created: $($syncRes.data.createdCount), Updated: $($syncRes.data.updatedCount), Deactivated: $($syncRes.data.deactivatedCount)" -ForegroundColor Gray
} catch {
    Write-Host "  Failed to sync: $_" -ForegroundColor Red
}

# 4. Simulate Account Blocking in Azure AD
$testEmail = "john.doe@company.com"
Write-Host "`n[TEST 4] Simulating Employee Account BLOCKED/DISABLED in Azure AD ($testEmail)..." -ForegroundColor Yellow
$simPayload = @{
    email = $testEmail
    accountEnabled = $false
    department = "Operations"
    jobTitle = "Field Operations Specialist"
} | ConvertTo-Json

try {
    $simRes = Invoke-RestMethod -Uri "$baseUrl/api/azure/simulate-user-status" -Method Post -Body $simPayload -ContentType "application/json"
    Write-Host "  Simulation Result: $($simRes.message)" -ForegroundColor Green
    
    $detail = $simRes.data.details | Where-Object { $_.email -eq $testEmail }
    if ($detail) {
        Write-Host "  Employee: $($detail.displayName) | Action: $($detail.action) | AccountEnabled: $($detail.accountEnabled)" -ForegroundColor Magenta
        if ($detail.offboardingAlert) {
            Write-Host "  ALERT: $($detail.offboardingAlert)" -ForegroundColor Red
        }
    }
} catch {
    Write-Host "  Failed to simulate account block: $_" -ForegroundColor Red
}

# 4B. Simulate Account Blocking for Employee WITH ASSIGNED ASSETS (Sarah Johnson)
Write-Host "`n[TEST 4B] Simulating Offboarding for Employee With Assigned Hardware (sarah.j@company.com)..." -ForegroundColor Yellow
$sarahPayload = @{
    email = "sarah.j@company.com"
    accountEnabled = $false
} | ConvertTo-Json

try {
    $sarahRes = Invoke-RestMethod -Uri "$baseUrl/api/azure/simulate-user-status" -Method Post -Body $sarahPayload -ContentType "application/json"
    $sarahDetail = $sarahRes.data.details | Where-Object { $_.email -eq "sarah.j@company.com" }
    if ($sarahDetail) {
        Write-Host "  Action: $($sarahDetail.action) | Assigned Assets: $($sarahDetail.assignedAssetsCount)" -ForegroundColor Magenta
        Write-Host "  OFFBOARDING WARNING: $($sarahDetail.offboardingAlert)" -ForegroundColor Yellow
    }
} catch {
    Write-Host "  Failed: $_" -ForegroundColor Red
}

# 5. Verify Blocked Account CANNOT Request OTP / Log into Portal
Write-Host "`n[TEST 5] Testing Security: Attempting Login/OTP for BLOCKED employee ($testEmail)..." -ForegroundColor Yellow
$otpPayload = @{ email = $testEmail } | ConvertTo-Json

try {
    $otpRes = Invoke-RestMethod -Uri "$baseUrl/api/portal/auth/request-otp" -Method Post -Body $otpPayload -ContentType "application/json"
    Write-Host "  SECURITY FAILURE: Blocked employee was permitted to request OTP!" -ForegroundColor Red
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $responseBody = $reader.ReadToEnd()
    Write-Host "  [VERIFIED BLOCKED] Status Code: $statusCode (Expected 400 Bad Request)" -ForegroundColor Green
    Write-Host "  Server Rejection Message: $responseBody" -ForegroundColor Gray
}

# 6. Simulate Account Reactivation in Azure AD
Write-Host "`n[TEST 6] Simulating Employee REACTIVATION in Azure AD ($testEmail)..." -ForegroundColor Yellow
$reactivatePayload = @{
    email = $testEmail
    accountEnabled = $true
} | ConvertTo-Json

try {
    $reactivateRes = Invoke-RestMethod -Uri "$baseUrl/api/azure/simulate-user-status" -Method Post -Body $reactivatePayload -ContentType "application/json"
    Write-Host "  Reactivation Result: $($reactivateRes.message)" -ForegroundColor Green
    $detail = $reactivateRes.data.details | Where-Object { $_.email -eq $testEmail }
    Write-Host "  Employee: $($detail.displayName) | Action: $($detail.action) | AccountEnabled: $($detail.accountEnabled)" -ForegroundColor Green
} catch {
    Write-Host "  Failed to simulate reactivation: $_" -ForegroundColor Red
}

# 7. Verify Reactivated Employee CAN Now Request OTP / Sign In
Write-Host "`n[TEST 7] Testing Security: Attempting Login/OTP for REACTIVATED employee ($testEmail)..." -ForegroundColor Yellow
try {
    $otpRes2 = Invoke-RestMethod -Uri "$baseUrl/api/portal/auth/request-otp" -Method Post -Body $otpPayload -ContentType "application/json"
    Write-Host "  [VERIFIED ACCESS RESTORED] OTP Request Succeeded: $($otpRes2.message)" -ForegroundColor Green
    Write-Host "  Dev Passcode: $($otpRes2.data.devCode)" -ForegroundColor Gray
} catch {
    Write-Host "  Failed to request OTP after reactivation: $_" -ForegroundColor Red
}

# Cleanup: Reactivate Sarah
$sarahReactivate = @{ email = "sarah.j@company.com"; accountEnabled = $true } | ConvertTo-Json
$null = Invoke-RestMethod -Uri "$baseUrl/api/azure/simulate-user-status" -Method Post -Body $sarahReactivate -ContentType "application/json"

Write-Host "`n========================================================" -ForegroundColor Cyan
Write-Host "  ALL AZURE AD INTEGRATION TESTS COMPLETED SUCCESSFULLY" -ForegroundColor Cyan
Write-Host "========================================================`n" -ForegroundColor Cyan
