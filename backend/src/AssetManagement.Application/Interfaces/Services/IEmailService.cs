namespace AssetManagement.Application.Interfaces.Services;

public interface IEmailService
{
    Task<bool> SendOtpEmailAsync(string toEmail, string otpCode, CancellationToken cancellationToken = default);
    Task<bool> SendTicketNotificationAsync(string toEmail, string subject, string body, CancellationToken cancellationToken = default);
}
