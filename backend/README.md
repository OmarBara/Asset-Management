# AssetFlow Backend: Clean / Layered Architecture (.NET 10 + PostgreSQL)

An enterprise-grade, clean-layered REST API backend for IT Asset, License, Accessory, Component, and Custody Management built with **.NET 10**, **C#**, **Entity Framework Core**, and **PostgreSQL (Npgsql)**.

---

## 🏛️ Architecture Overview

The solution adheres strictly to **Clean / Layered Architecture** with the **Repository Pattern** and **Unit of Work**:

```
backend/
├── AssetManagement.slnx
└── src/
    ├── AssetManagement.Domain/          # Core Domain Entities, Enums, Repository & UnitOfWork Interfaces
    ├── AssetManagement.Application/     # Business Logic, DTOs, Service Interfaces, Mappings
    ├── AssetManagement.Infrastructure/  # EF Core, PostgreSQL DbContext, Repositories, UnitOfWork, Seeder
    └── AssetManagement.Api/             # ASP.NET Core Web API, Controllers, Middleware, Swagger UI
```

### Layer Responsibilities

| Layer | Responsibility | Dependencies |
|---|---|---|
| **Domain** | Contains pure business entities (`Asset`, `License`, `User`, `History`), enums, audit interfaces (`IAuditableEntity`, `ISoftDeletable`), and repository interfaces. Zero external dependencies. | *None* |
| **Application** | Use cases, Service interfaces & implementations, Data Transfer Objects (DTOs), mapping extensions, validation. | `Domain` |
| **Infrastructure** | EF Core `ApplicationDbContext`, PostgreSQL configuration, `GenericRepository<T>`, specialized repository implementations (`AssetRepository`, `LicenseRepository`), and `UnitOfWork`. | `Domain`, `Application` |
| **Api** | REST Controllers, Global Exception Handling Middleware, CORS for React frontend (`http://localhost:5173`), Swagger UI documentation. | `Application`, `Infrastructure` |

---

## 🔑 Key Design Patterns & Practices

1. **Repository Pattern with Unit of Work (`IUnitOfWork`):**
   - Coordinates multi-entity transactions (`BeginTransactionAsync`, `CommitTransactionAsync`, `RollbackTransactionAsync`).
   - Ensures data consistency when checking out assets, modifying stock, or offboarding employees.
2. **DTO (Data Transfer Object) Abstraction:**
   - Domain entities are never exposed directly to HTTP consumers.
   - All endpoints accept and return tailored DTOs (`AssetDto`, `CreateAssetDto`, `UserEquipmentCustodyDto`).
3. **Automated Sequential Asset Tagging:**
   - `IAssetRepository.GetNextAssetTagAsync()` inspects all tags in the database, extracts the highest numerical sequence, and generates the next available zero-padded tag (e.g., `AST-003` → `AST-004`).
4. **Soft Delete & Automated Auditing:**
   - Global query filters ensure deleted records are hidden by default (`IsDeleted = false`).
   - `ApplicationDbContext` automatically updates `CreatedAt` and `UpdatedAt` timestamps on `SaveChangesAsync()`.
5. **Standardized API Response Wrapper:**
   - Every endpoint returns `ApiResponse<T>` with `{ success, message, data, errors }`.
6. **Graceful Startup Database Seeding:**
   - `DbInitializer.SeedAsync()` automatically seeds initial hardware assets, licenses, accessories, and users matching the React frontend.
   - If PostgreSQL is offline on launch, the app logs a warning and gracefully starts so configuration can be adjusted without crashing.

---

## 🚀 Getting Started

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- PostgreSQL (Docker or local installation)

### 1. Database Configuration
Update the connection string in `src/AssetManagement.Api/appsettings.json`:
```json
"ConnectionStrings": {
  "DefaultConnection": "Host=localhost;Port=5432;Database=AssetManagementDb;Username=postgres;Password=postgres"
}
```

*Tip: If using Docker, spin up PostgreSQL with:*
```bash
docker run --name assetflow-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=AssetManagementDb -p 5432:5432 -d postgres:latest
```

### 2. Build the Solution
```bash
cd backend
dotnet build AssetManagement.slnx
```

### 3. Run the API
```bash
cd src/AssetManagement.Api
dotnet run
```

### 4. Explore Endpoints & Swagger UI
- **Swagger Documentation:** `http://localhost:5255/swagger` (or port specified in `launchSettings.json`)
- **Interactive HTTP Testing:** Open and execute queries in `src/AssetManagement.Api/AssetManagement.Api.http`.

---

## 📡 Core API Endpoints

- **Assets:**
  - `GET /api/assets` - Get all assets
  - `GET /api/assets/{id}` - Get asset details
  - `GET /api/assets/next-tag?prefix=AST-` - Auto-generate next sequential asset tag
  - `POST /api/assets` - Create new asset (auto-generates tag if omitted)
  - `PUT /api/assets/{id}` - Update asset specs
  - `DELETE /api/assets/{id}?permanent=false` - Soft-retire or permanently delete
  - `POST /api/assets/{id}/checkout` - Assign hardware to employee
  - `POST /api/assets/{id}/checkin` - Return hardware to stock
  - `POST /api/assets/{id}/auto-depreciate` - 36-month straight-line book value calculation
- **Licenses:**
  - `GET /api/licenses` - Software licenses with seat counts
  - `POST /api/licenses` - Create master license with batch seats
  - `POST /api/licenses/seats/assign` - Assign seat to user or asset
  - `POST /api/licenses/seats/{id}/revoke` - Release seat back to pool
- **Accessories & Components:**
  - `GET /api/accessories` & `POST /api/accessories/{id}/checkout`
  - `GET /api/components` & `POST /api/components/{id}/checkout`
- **Users & Custody:**
  - `GET /api/users` - Directory of employees
  - `GET /api/users/{userName}/custody` - Full profile of hardware & software held by user
  - `POST /api/users/{userName}/offboard` - 1-Click offboard: returns all hardware and revokes licenses
- **Reports & Activity:**
  - `GET /api/reports/dashboard` - Real-time metrics & expiring warranty alerts
  - `GET /api/reports/activity-logs` - Full audit trail
