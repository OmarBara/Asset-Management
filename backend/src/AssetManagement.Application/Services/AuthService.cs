using AssetManagement.Application.DTOs.Auth;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Users;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Application.Mappings;
using AssetManagement.Domain.Interfaces;

namespace AssetManagement.Application.Services;

public class AuthService : IAuthService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ITokenGenerator _tokenGenerator;

    public AuthService(
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher,
        ITokenGenerator tokenGenerator)
    {
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _tokenGenerator = tokenGenerator;
    }

    public async Task<ApiResponse<AuthResponseDto>> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
            return ApiResponse<AuthResponseDto>.Fail("Username and password are required.");

        var users = await _unitOfWork.Users.FindAsync(
            u => u.Username.ToLower() == request.Username.Trim().ToLower() || 
                 u.Email.ToLower() == request.Username.Trim().ToLower(),
            cancellationToken);

        var user = users.FirstOrDefault();
        if (user == null)
            return ApiResponse<AuthResponseDto>.Fail("Invalid username or password.");

        if (!user.AccountEnabled || (user.Status != null && user.Status.Equals("inactive", StringComparison.OrdinalIgnoreCase)))
            return ApiResponse<AuthResponseDto>.Fail("Access denied: Your account is deactivated or blocked in Microsoft Entra / Azure AD. Contact your IT administrator.");

        bool isValid = _passwordHasher.VerifyPassword(request.Password, user.PasswordHash);
        if (!isValid)
            return ApiResponse<AuthResponseDto>.Fail("Invalid username or password.");

        var token = _tokenGenerator.GenerateAccessToken(user);
        var refreshToken = _tokenGenerator.GenerateRefreshToken();

        return ApiResponse<AuthResponseDto>.Ok(new AuthResponseDto
        {
            User = user.ToDto(),
            Token = token,
            RefreshToken = refreshToken
        }, "Login successful.");
    }

    public async Task<ApiResponse<AuthResponseDto>> RefreshTokenAsync(RefreshTokenRequestDto request, CancellationToken cancellationToken = default)
    {
        // For stateless refresh in development, generate a fresh token or validate refresh token
        if (string.IsNullOrWhiteSpace(request.Token))
            return ApiResponse<AuthResponseDto>.Fail("Token is required.");

        // Read user ID from existing token handler if needed, or return renewed token
        return ApiResponse<AuthResponseDto>.Ok(new AuthResponseDto
        {
            Token = request.Token,
            RefreshToken = _tokenGenerator.GenerateRefreshToken()
        });
    }

    public async Task<ApiResponse<UserDto>> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _unitOfWork.Users.GetByIdAsync(userId, cancellationToken);
        if (user == null)
            return ApiResponse<UserDto>.Fail("User not found.");

        return ApiResponse<UserDto>.Ok(user.ToDto());
    }
}
