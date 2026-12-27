using System.Net;
using System.Net.Mail;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace AssetManagement.Infrastructure.Services;

public class EmailService : IEmailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IConfiguration configuration, ILogger<EmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<bool> SendOtpEmailAsync(string toEmail, string otpCode, CancellationToken cancellationToken = default)
    {
        var smtpServer = _configuration["Email:SmtpServer"];
        var senderEmail = _configuration["Email:SenderEmail"] ?? "support@assetflow.local";
        var senderName = _configuration["Email:SenderName"] ?? "AssetFlow IT Support";

        // Always print a high-visibility banner in logs for rapid local dev / testing
        _logger.LogInformation("\n" +
            "╔════════════════════════════════════════════════════════════════════════╗\n" +
            "║                  ASSETFLOW IT SUPPORT - OTP CODE                       ║\n" +
            "╠════════════════════════════════════════════════════════════════════════╣\n" +
            $"║  Recipient : {toEmail,-57} ║\n" +
            $"║  OTP Code  : {otpCode,-57} ║\n" +
            "║  Validity  : 10 Minutes                                                ║\n" +
            "╚════════════════════════════════════════════════════════════════════════╝");

        if (string.IsNullOrWhiteSpace(smtpServer))
        {
            // Development mode without SMTP server configured -> success
            return true;
        }

        try
        {
            var port = int.TryParse(_configuration["Email:Port"], out int p) ? p : 587;
            var enableSsl = bool.TryParse(_configuration["Email:EnableSsl"], out bool ssl) ? ssl : true;
            var username = _configuration["Email:Username"];
            var password = _configuration["Email:Password"];

            using var client = new SmtpClient(smtpServer, port)
            {
                EnableSsl = enableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false
            };

            if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(password))
            {
                client.Credentials = new NetworkCredential(username, password);
            }

            var mail = new MailMessage
            {
                From = new MailAddress(senderEmail, senderName),
                Subject = $"Your IT Support Verification Code: {otpCode}",
                Body = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <h2 style=""color: #2563eb; margin-top: 0;"">AssetFlow IT Support Portal</h2>
    <p>Hello,</p>
    <p>You requested a one-time verification passcode to access the IT Support Helpdesk Portal.</p>
    <div style=""background-color: #f1f5f9; padding: 18px; border-radius: 6px; text-align: center; margin: 24px 0;"">
        <span style=""font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1e293b;"">{otpCode}</span>
    </div>
    <p style=""color: #64748b; font-size: 14px;"">This code will expire in 10 minutes. If you did not request this, you can safely ignore this email.</p>
    <hr style=""border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;"" />
    <p style=""font-size: 12px; color: #94a3b8;"">AssetFlow IT Services &amp; Asset Management System</p>
</div>",
                IsBodyHtml = true
            };

            mail.To.Add(toEmail);
            await client.SendMailAsync(mail, cancellationToken);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send OTP email via SMTP to {Email}", toEmail);
            // In dev mode, still return true since OTP was logged above
            return true;
        }
    }

    public async Task<bool> SendTicketNotificationAsync(string toEmail, string subject, string body, CancellationToken cancellationToken = default)
    {
        var smtpServer = _configuration["Email:SmtpServer"];
        var senderEmail = _configuration["Email:SenderEmail"] ?? "support@assetflow.local";
        var senderName = _configuration["Email:SenderName"] ?? "AssetFlow IT Support";

        _logger.LogInformation("Ticket notification for {Email}: {Subject}", toEmail, subject);

        if (string.IsNullOrWhiteSpace(smtpServer))
            return true;

        try
        {
            var port = int.TryParse(_configuration["Email:Port"], out int p) ? p : 587;
            var enableSsl = bool.TryParse(_configuration["Email:EnableSsl"], out bool ssl) ? ssl : true;
            var username = _configuration["Email:Username"];
            var password = _configuration["Email:Password"];

            using var client = new SmtpClient(smtpServer, port)
            {
                EnableSsl = enableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false
            };

            if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(password))
            {
                client.Credentials = new NetworkCredential(username, password);
            }

            var mail = new MailMessage
            {
                From = new MailAddress(senderEmail, senderName),
                Subject = subject,
                Body = body,
                IsBodyHtml = true
            };

            mail.To.Add(toEmail);
            await client.SendMailAsync(mail, cancellationToken);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send ticket notification to {Email}", toEmail);
            return false;
        }
    }
}
