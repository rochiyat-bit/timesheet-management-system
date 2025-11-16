# API Documentation

## Base URL

**Development**: `http://localhost:3001/api`
**Production**: `https://your-domain.com/api`

## Authentication

All authenticated endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## Response Format

### Success Response
```json
{
  "data": {...},
  "pagination": {  // For paginated endpoints
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

### Error Response
```json
{
  "error": "Error message",
  "details": [  // Optional, for validation errors
    {
      "path": "field.name",
      "message": "Validation message"
    }
  ]
}
```

## Endpoints

### Authentication

#### POST /auth/login
Login to the system.

**Request Body**:
```json
{
  "email": "user@company.com",
  "password": "password123"
}
```

**Response**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "clx123456",
    "email": "user@company.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "EMPLOYEE",
    "department": {
      "id": "dept123",
      "name": "Engineering"
    }
  }
}
```

#### POST /auth/register
Register a new user.

**Request Body**:
```json
{
  "email": "newuser@company.com",
  "password": "password123",
  "firstName": "Jane",
  "lastName": "Smith",
  "departmentId": "dept123"
}
```

#### GET /auth/me
Get current user information.

**Headers**: `Authorization: Bearer <token>`

**Response**:
```json
{
  "user": {
    "id": "clx123456",
    "email": "user@company.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "EMPLOYEE",
    "department": {...},
    "manager": {...}
  }
}
```

### Timesheets

#### GET /timesheets
List timesheets with filters.

**Query Parameters**:
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 10)
- `status` (string): Filter by status (DRAFT, SUBMITTED, APPROVED, REJECTED)
- `userId` (string): Filter by user ID (Admin/Manager only)

**Response**:
```json
{
  "data": [
    {
      "id": "ts123",
      "userId": "user123",
      "user": {
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@company.com"
      },
      "periodStart": "2024-11-11T00:00:00.000Z",
      "periodEnd": "2024-11-17T23:59:59.999Z",
      "status": "APPROVED",
      "totalHours": 40,
      "entries": [...],
      "createdAt": "2024-11-10T10:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  }
}
```

#### POST /timesheets
Create a new timesheet.

**Request Body**:
```json
{
  "periodStart": "2024-11-11T00:00:00.000Z",
  "periodEnd": "2024-11-17T23:59:59.999Z",
  "notes": "Regular work week"
}
```

#### PUT /timesheets/:id
Update a timesheet with entries.

**Request Body**:
```json
{
  "notes": "Updated notes",
  "entries": [
    {
      "projectId": "proj123",
      "date": "2024-11-11T00:00:00.000Z",
      "hours": 8,
      "description": "Development work",
      "taskType": "Development"
    }
  ]
}
```

#### POST /timesheets/:id/submit
Submit timesheet for approval.

**Response**:
```json
{
  "data": {
    "id": "ts123",
    "status": "SUBMITTED",
    "submittedAt": "2024-11-15T14:30:00.000Z"
  }
}
```

#### POST /timesheets/:id/approve
Approve or reject a timesheet (Manager/Admin only).

**Request Body**:
```json
{
  "action": "APPROVED",  // or "REJECTED", "REVISION_REQUESTED"
  "comments": "Looks good!"
}
```

### Projects

#### GET /projects
List all projects.

**Query Parameters**:
- `page` (number): Page number
- `limit` (number): Items per page
- `search` (string): Search by name or code
- `status` (string): Filter by status
- `departmentId` (string): Filter by department

#### POST /projects
Create a new project (Admin/Manager only).

**Request Body**:
```json
{
  "code": "PROJ-001",
  "name": "E-Commerce Platform",
  "description": "New platform development",
  "status": "ACTIVE",
  "departmentId": "dept123",
  "startDate": "2024-01-01T00:00:00.000Z"
}
```

#### POST /projects/:id/members
Add a member to a project (Admin/Manager only).

**Request Body**:
```json
{
  "userId": "user123",
  "role": "Full Stack Developer",
  "hourlyRate": 75.0
}
```

### Reports

#### GET /reports/dashboard
Get dashboard statistics based on user role.

**Response (Admin)**:
```json
{
  "data": {
    "totalUsers": 150,
    "totalProjects": 25,
    "totalDepartments": 8,
    "pendingTimesheets": 12,
    "approvedTimesheets": 245,
    "totalHoursThisMonth": 5600
  }
}
```

**Response (Manager)**:
```json
{
  "data": {
    "teamMembers": 8,
    "pendingTimesheets": 3,
    "teamHoursThisMonth": 320
  }
}
```

**Response (Employee)**:
```json
{
  "data": {
    "myTimesheets": 12,
    "myHoursThisMonth": 160,
    "myProjects": 3
  }
}
```

#### GET /reports/hours-by-project
Get hours breakdown by project (Admin/Manager only).

**Query Parameters**:
- `startDate` (string): Start date (ISO 8601)
- `endDate` (string): End date (ISO 8601)

**Response**:
```json
{
  "data": [
    {
      "project": {
        "id": "proj123",
        "name": "E-Commerce Platform",
        "code": "PROJ-001"
      },
      "totalHours": 320,
      "entries": 45
    }
  ]
}
```

## Error Codes

| Code | Description |
|------|-------------|
| 400  | Bad Request - Invalid input |
| 401  | Unauthorized - Invalid or missing token |
| 403  | Forbidden - Insufficient permissions |
| 404  | Not Found - Resource doesn't exist |
| 500  | Internal Server Error |

## Rate Limiting

API requests are limited to prevent abuse:
- **Window**: 15 minutes
- **Max Requests**: 100 per window

When rate limit is exceeded, API returns:
```json
{
  "error": "Too many requests, please try again later"
}
```

## Pagination

Paginated endpoints support these parameters:
- `page`: Page number (starts at 1)
- `limit`: Items per page (max 100)

Response includes pagination metadata:
```json
{
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 245,
    "totalPages": 25
  }
}
```

## Filtering & Searching

Most list endpoints support:
- `search`: Full-text search
- Entity-specific filters (status, role, etc.)

Example:
```
GET /api/users?search=john&role=EMPLOYEE&departmentId=dept123
```
