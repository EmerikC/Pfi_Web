# Posts App Development Notes

## Architecture & Patterns

### File Structure
- **index.html** - Main HTML structure with Bootstrap 5
- **js/accounts_API.js** - Authentication API calls (Login, Logout, Register, Verify)
- **js/posts_API.js** - Posts CRUD API calls
- **js/siteUI.js** - Main UI logic, view management, form rendering
- **js/pageManager.js** - Infinite scroll & pagination
- **js/session.js** - Timeout/expiration management
- **js/validation.js** - Form validation
- **js/dateUtilities.js** - Date formatting utilities
- **js/imageControl.js** - Image upload/preview

### UI Management Patterns

#### View Management Functions
- `intialView()` - Reset UI to default state (show/hide elements)
- `showPosts(reset)` - Display posts list view
- `hidePosts()` - Hide posts panel, pause periodic refresh
- `showForm()` - Hide posts, show form container with commit/abort buttons
- `showAbout()` - Display about section

#### Form Rendering Pattern
All forms follow this structure:
```javascript
function renderXXXForm() {
    $("#form").show();
    $("#form").empty();
    $("#form").append(` /* HTML form */ `);
    
    // CRITICAL: Always use .off() before .on() to prevent duplicate event handlers
    $('#formId').off();
    $('#formId').on("submit", async function(event) {
        event.preventDefault();
        // Handle form submission
        // Call API
        // Handle success/error
        // Navigate to appropriate view
    });
    
    // Also .off() any buttons that persist across forms
    $('#commit').off();
    $('#commit').on("click", function() { /* ... */ });
    $('#cancel').off();
    $('#cancel').on("click", function() { /* ... */ });
}
```

**Event Handler Management**
- Always call `.off()` before `.on()` to remove previous handlers
- This prevents duplicate API calls when forms are rendered multiple times
- Applies to: form submissions, button clicks, any reusable elements
- Elements removed via `.empty()` automatically lose their handlers

#### Header Icons State Management
Icons controlled by:
- `updateUIForUser()` - Shows/hides login/register/createPost based on `currentUser`
- `intialView()` - Resets icon visibility to default state
- Icons: `#createPost`, `#commit`, `#abort`, `#showSearch`, `#loginCmd`, `#registerCmd`, `#menu`

### Session Management

#### Current User State
- `currentUser` - Global variable holding logged-in user object
- Stored in `sessionStorage.getItem('user')` as JSON
- Token stored separately in `sessionStorage.getItem('token')`
- Initialized on page load in `Init_UI()`

#### User Authorization Levels
- **Anonymous (0)** - Read-only access
- **User (1)** - Can create likes
- **SuperUser (2)** - Can create/edit/delete own posts
- **Admin (3)** - Full access, can delete any post

### API Patterns

#### Standard API Structure
```javascript
static async MethodName(params) {
    this.initHttpState();
    return new Promise(resolve => {
        $.ajax({
            url: this.API_URL() + "/endpoint",
            type: 'GET/POST/PUT/DELETE',
            contentType: 'application/json',
            data: JSON.stringify(data), // for POST/PUT
            success: (result) => { resolve(result); },
            error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
        });
    });
}
```

#### Error Handling
- `API.error` - Boolean flag set after failed requests
- `API.currentHttpError` - Error message from xhr.responseJSON.error_description
- `API.currentStatus` - HTTP status code
- `showError(message)` - Display error popup
- `renderError(message)` - Render error in form container

### Dropdown Menu Pattern
`updateDropDownMenu()` builds dropdown dynamically:
1. If logged in: Show user name + logout option
2. Category filter options (with checkmarks)
3. About option
4. Event handlers attached after rendering

### Posts Rendering

#### Post Structure
Posts include:
- Header: Category, Edit/Delete icons (if authorized)
- Title, Image, Date
- Text with expand/collapse functionality
- Likes display (if implemented)

#### Periodic Refresh
- Every 10 seconds (`periodicRefreshPeriod`)
- Checks ETag, updates visible posts if changed
- Paused when `periodic_Refresh_paused = true`
- Updates only posts in viewport (`$.fn.isInViewport()`)

### Form Data Extraction
`getFormData($form)` - Serializes form, strips HTML tags to prevent injection

### Current Implementation Status

#### ✅ Completed Features
- Login/Logout system
- Register new users
- Session persistence (sessionStorage)
- UI adaptation based on login state
- Dropdown menu with user info
- Posts CRUD operations
- Category filtering
- Keyword search
- Periodic refresh with ETag caching
- Infinite scroll pagination

#### Backend Endpoints Available
- **POST** `/token` - Login
  - Returns: `{ Access_token, User: { Id, Name, Email, Avatar, Authorizations: { readAccess, writeAccess }, VerifyCode, Created } }`
- **GET** `/accounts/logout?userId=...` - Logout
  - Returns: void (200 OK)
- **POST** `/accounts/register` - Register
  - Payload: `{ Name, Email, Password }`
  - Returns: `{ Id, Name, Email, Avatar, Authorizations, VerifyCode, Created }`
- **GET** `/accounts/verify?id=...&code=...` - Email verification
  - Returns: `{ Id, Name, Email, Avatar, Authorizations, VerifyCode: "verified", Created }`
- **HEAD** `/api/posts` - Get ETag
  - Returns: ETag header string
- **GET** `/api/posts` - List posts (with query params)
  - Query params: `?sort=field`, `&category=name`, `&keywords=word1,word2`, `&limit=n&offset=n`
  - Returns: `[{ Id, Title, Text, Category, Image, Date, OwnerId, Likes: [], OwnerName, OwnerAvatar }]`
- **GET** `/api/posts/:id` - Get single post
  - Returns: `{ Id, Title, Text, Category, Image, Date, OwnerId, Likes: [], OwnerName, OwnerAvatar }`
- **POST** `/api/posts` - Create post (superUser+)
  - Payload: `{ Title, Text, Category, Image, Date }` (OwnerId set server-side)
  - Returns: `{ Id, Title, Text, Category, Image, Date, OwnerId }`
- **PUT** `/api/posts/:id` - Update post (superUser owner)
  - Payload: `{ Title, Text, Category, Image, Date }`
  - Returns: `{ Id, Title, Text, Category, Image, Date, OwnerId, Likes, OwnerName, OwnerAvatar }`
- **DELETE** `/api/posts/:id` - Delete post (admin or superUser owner)
  - Returns: void (204 No Content)
- **POST** `/api/postlikes` - Like post (user+)
  - Payload: `{ PostId }` (UserId set server-side)
  - Returns: `{ Id, PostId, UserId }`
- **DELETE** `/api/postlikes/:id` - Unlike post (user+ owner)
  - Returns: void (204 No Content)

#### Security Notes
- Posts require `OwnerId` field (set server-side to authenticated user)
- Authorization checked before resource fetch on server
- Token must be included in requests for protected endpoints
- NULL-safe user ID extraction prevents crashes

### Key Variables to Track
- `currentUser` - Logged-in user object (or null)
  - Properties: `{ Id, Name, Email, Avatar, Authorizations: { readAccess, writeAccess }, VerifyCode, Created }`
- `currentETag` - Current posts ETag for caching (string)
- `selectedCategory` - Active category filter (string)
- `showKeywords` - Search visibility toggle (boolean)
- `periodic_Refresh_paused` - Pause periodic updates during forms/errors (boolean)
- `postsPanel` - PageManager instance for infinite scroll
- `categories` - Array of category strings extracted from posts

### API Response Objects Reference

#### Posts_API Responses
```javascript
// Posts_API.Get(id) or Posts_API.GetQuery(queryString)
{
    ETag: "string",
    data: Post | Post[] // Single post or array
}

// Post object structure
{
    Id: "uuid-string",
    Title: "string",
    Text: "string",
    Category: "string",
    Image: "url-string",
    Date: 1234567890, // Unix timestamp in milliseconds
    OwnerId: "uuid-string",
    Likes: [], // Array of like objects (if implemented)
    OwnerName: "string", // Bound from User via OwnerId
    OwnerAvatar: "url-string" // Bound from User via OwnerId
}
```

#### Accounts_API Responses
```javascript
// Accounts_API.Login(email, password)
{
    Access_token: "token-string",
    User: {
        Id: "uuid-string",
        Name: "string",
        Email: "string",
        Avatar: "url-string",
        Authorizations: {
            readAccess: 0-3, // 0=anonymous, 1=user, 2=superUser, 3=admin
            writeAccess: 0-3
        },
        VerifyCode: "verified" | "123456", // "verified" or 6-digit code
        Created: 1234567890 // Unix timestamp
    }
}

// Accounts_API.Register(data)
// Returns User object (same as Login.User)

// Accounts_API.Verify(id, code)
// Returns User object with VerifyCode: "verified"
```

#### Error State
```javascript
// After any API call, check:
API_Class.error // boolean - true if request failed
API_Class.currentHttpError // string - error message
API_Class.currentStatus // number - HTTP status code (401, 403, 404, etc.)
```

### Consistency Checklist for New Features
- [ ] Follow form rendering pattern with `showForm()` and form submission handler
- [ ] **Always use `.off()` before `.on()` to prevent duplicate event handlers**
- [ ] Update `intialView()` if adding new header icons
- [ ] Update `updateUIForUser()` if feature depends on login state
- [ ] Add API method to appropriate API class (Accounts_API or Posts_API)
- [ ] Handle success/error states consistently
- [ ] Use `popupMessage()` for notifications
- [ ] Use `showError()` for critical errors
- [ ] Pause periodic refresh during forms (`periodic_Refresh_paused = true`)
- [ ] Clear forms with `$("#form").empty()` before rendering
- [ ] Use `getFormData($form)` for form serialization
- [ ] Check authorization levels match backend requirements
- [ ] Update dropdown menu if adding user-related options
- [ ] Maintain Bootstrap 5 and Font Awesome icon consistency
