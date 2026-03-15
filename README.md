# InvisiGate

Self-hosted bot detection and security monitoring platform (backend + dashboard + web snippet + desktop app).

## Quick Start (Dev)

### 1) Backend (API)

1. `cd backend`
2. `cp .env.example .env`
3. `npm install`
4. `npm run init-db`
5. `npm start`

### 2) Frontend (Dashboard)

1. `cd Frontend`
2. `cp .env.example .env`
3. `npm install`
4. `npm run dev`

> The frontend expects the backend at `http://localhost:3000/api` by default (set `VITE_API_BASE_URL` in `.env`).

### 3) Electron (Desktop App)

1. `cd electron`
2. `npm install`
3. `npm run start`

---

## User Guide

A comprehensive guide to using the InvisiGate desktop application for bot detection and security monitoring.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Running the Application](#running-the-application)
3. [Creating a Site](#creating-a-site)
4. [Configuring the Test Site](#configuring-the-test-site)
5. [Using Your Own Website](#using-your-own-website)
6. [Using the Test Site](#using-the-test-site)
7. [Viewing Event Logs](#viewing-event-logs)
8. [Troubleshooting](#troubleshooting)

---

## Getting Started

### Prerequisites

- **Backend Server**: The InvisiGate backend must be running and accessible. The application is configured to connect to `http://192.168.2.247:3000` by default.
- **Windows 10/11**: The application runs on Windows (portable executable).

### What You'll Need

- The InvisiGate executable file (`.exe`)
- A test site HTML file (included: `test-site.html`)
- Access to the backend server

---

## Running the Application

### Step 1: Launch the Executable

1. **Locate the executable**: Find `InvisiGate.exe` (or `InvisiGate-portable.exe`) in your file system.
2. **Double-click** the executable to launch the application.
3. **Wait for the application to load**: The application window will open, showing the login page.

### Step 2: Login or Register

**First Time Users:**
1. Click on **"Register"** or **"Create Account"** if available.
2. Fill in your details:
   - **Name**: Your full name
   - **Email**: Your email address
   - **Password**: A secure password
3. Click **"Register"** to create your account.
4. You will be automatically logged in.

**Existing Users:**
1. Enter your **Email** and **Password**.
2. Click **"Login"** to access the dashboard.

### Step 3: Access the Dashboard

After successful login, you'll be taken to the **Dashboard** where you can:
- View security statistics
- See recent activity
- Access all features via the sidebar

---

## Creating a Site

A **Site** in InvisiGate represents a website you want to protect. Each site gets a unique **Site Key** that you'll use to integrate InvisiGate into your website.

### Step 1: Navigate to Sites

1. In the sidebar, click on **"Sites"** (or use the navigation menu).
2. You'll see the Sites page with a list of your existing sites (if any).

### Step 2: Create a New Site

1. Click the **"Create Site"** or **"Add New Site"** button (usually a "+" or "New Site" button).
2. A modal dialog will appear with fields:
   - **Site Name**: Enter a descriptive name for your site (e.g., "My Website", "Test Site", "Production Site")
   - **Domain** (optional): Enter your website's domain (e.g., "example.com") if you have one
3. Fill in the **Site Name** field (required).
4. Optionally fill in the **Domain** field.
5. Click **"Create"** or **"Submit"**.

### Step 3: Save Your Credentials

After creating a site, a dialog will appear with your **credentials**:

```
Site created!

Site Key: site_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
API Key: ig_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
API Secret: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

Save these credentials securely!
```

**⚠️ IMPORTANT**: 
- Copy and save these credentials in a secure location.
- The **Site Key** is what you'll use in your website's HTML.
- The **API Key** and **API Secret** are for programmatic access (optional for basic usage).
- The **API Secret** is only shown once and cannot be retrieved later!

### Step 4: Verify Site Creation

1. Your new site should appear in the **Sites** list.
2. Click on the site or **"View Details"** to see:
   - Site Key
   - Domain (if provided)
   - API Keys
   - Creation date

### Finding Your Site Key Later

If you need to find your Site Key again:
1. Go to **Sites** page.
2. Find your site in the list.
3. Click on **"View Details"** or the site name.
4. The Site Key will be displayed in the details modal.

---

## Configuring the Test Site

The provided `test-site.html` file is a ready-to-use test page for verifying InvisiGate integration.

### Step 1: Locate the Test Site File

Find `test-site.html` in the InvisiGate directory (usually in the root folder).

### Step 2: Open the File

1. **Right-click** on `test-site.html`.
2. Select **"Open with"** → Choose your preferred browser (Chrome, Firefox, Edge, etc.).

Alternatively:
- **Double-click** the file (if HTML files are associated with a browser).
- **Drag and drop** the file into a browser window.

### Step 3: Update the Site Key

1. **Open** `test-site.html` in a **text editor** (Notepad, VS Code, Notepad++, etc.).
2. **Find** line 148 which looks like:
   ```html
   <script 
       src="http://192.168.2.247:3000/invisigate-snippet.js" 
       data-site-key="site_c7e217e0d45f432ba749ac85760f710c"
       data-api-url="http://192.168.2.247:3000/v1"
       async>
   </script>
   ```
3. **Replace** the `data-site-key` value with **your Site Key** from Step 3 of "Creating a Site":
   ```html
   data-site-key="YOUR_ACTUAL_SITE_KEY_HERE"
   ```
4. **Save** the file.

### Step 4: Verify Backend URL

Ensure the `src` and `data-api-url` attributes point to your backend server:

```html
src="http://192.168.2.247:3000/invisigate-snippet.js"
data-api-url="http://192.168.2.247:3000/v1"
```

**If your backend is at a different address:**
- Replace `192.168.2.247:3000` with your backend's IP address and port.

### Step 5: Test the Configuration

1. **Open** the updated `test-site.html` in your browser.
2. **Open Developer Tools** (Press `F12` or right-click → "Inspect").
3. Go to the **Console** tab.
4. You should see messages indicating:
   - Script is loading
   - Signals are being sent
   - No errors related to site key

If you see errors about the site key, double-check that:
- You copied the entire Site Key (it should start with `site_`).
- There are no extra spaces or characters.
- The Site Key matches exactly what was shown when you created the site.

---

## Using Your Own Website

You can integrate InvisiGate into any website by adding the script snippet.

### Step 1: Add the Script Tag

Add this script tag to your website's HTML, typically just before the closing `</body>` tag:

```html
<script 
    src="http://192.168.2.247:3000/invisigate-snippet.js" 
    data-site-key="YOUR_SITE_KEY_HERE"
    data-api-url="http://192.168.2.247:3000/v1"
    async>
</script>
```

**Replace:**
- `YOUR_SITE_KEY_HERE` with your actual Site Key from the dashboard
- `http://192.168.2.247:3000` with your backend server URL if different

### Step 2: Placement

- **Best location**: Just before `</body>` tag
- **Alternative**: In the `<head>` section (still works)

### Step 3: Verify Integration

1. **Open your website** in a browser.
2. **Open Developer Tools** (`F12`).
3. Check the **Console** for any errors.
4. Check the **Network** tab for requests to `/v1/decide`.

If you see requests to `/v1/decide` with status `200`, integration is successful!

---

## Using the Test Site

The test site (`test-site.html`) provides various ways to test InvisiGate functionality.

### Step 1: Open the Test Site

1. Open `test-site.html` in your browser (after updating the Site Key).
2. You should see a page titled **"InvisiGate Test Site"** with instructions and buttons.

### Step 2: Normal Usage Testing

**The script automatically tracks:**
- Mouse movements
- Mouse clicks
- Keyboard inputs
- Scroll events
- Page interactions

**To test normal usage:**
1. Simply **interact** with the page:
   - Move your mouse around
   - Click buttons
   - Type in text fields
   - Scroll the page
2. Open **Developer Tools** (`F12`) → **Console** tab to see:
   - Signals being collected
   - API responses
   - Any errors or warnings

### Step 3: Manual Signal Testing

The test site includes buttons to test different risk levels:

1. **Test Allow (Low Risk)**: Sends signals simulating normal user behavior
   - Click the **"Test Allow (Low Risk)"** button
   - This should result in an "Allow" action

2. **Test Delay (Medium Risk)**: Sends signals simulating suspicious behavior
   - Click the **"Test Delay (Medium Risk)"** button
   - This may result in a "Delay" action

3. **Test Challenge (High Risk)**: Sends signals simulating bot-like behavior
   - Click the **"Test Challenge (High Risk)"** button
   - This may trigger a challenge

4. **Test OTP (Very High Risk)**: Sends signals simulating very suspicious behavior
   - Click the **"Test OTP (Very High Risk)"** button
   - This may trigger an OTP verification

5. **Test Block (Critical Risk)**: Sends signals simulating malicious behavior
   - Click the **"Test Block (Critical Risk)"** button
   - This may result in blocking

### Step 4: Monitor in Console

**Open Developer Tools** (`F12`) and check:

1. **Console Tab**: 
   - Look for log messages about signals being sent
   - Check for API responses showing the action taken (Allow, Delay, Challenge, etc.)
   - Note any errors or warnings

2. **Network Tab**:
   - Filter for `/v1/decide` requests
   - Click on a request to see:
     - **Request Payload**: The signals sent
     - **Response**: The action decision (Allow, Delay, Challenge, etc.)

### Step 5: Understand Responses

The API will return one of these actions:
- **Allow**: Low risk, user can proceed
- **Delay**: Medium risk, slight delay before proceeding
- **Challenge**: High risk, user needs to complete a challenge
- **OTP**: Very high risk, OTP verification required
- **Block**: Critical risk, access denied

---

## Viewing Event Logs

The **Events Log** page shows all security events detected by InvisiGate for your sites.

### Step 1: Navigate to Events Log

1. In the **sidebar**, click on **"Events Log"** or **"Events"**.
2. The Events Log page will open.

### Step 2: Select a Site

1. **At the top of the page**, you'll see a dropdown to select a site.
2. **Click** the dropdown and select the site you want to view events for.
3. Events will automatically load for the selected site.

**If no sites appear:**
- Make sure you've created at least one site (see "Creating a Site").
- Refresh the page.

### Step 3: Understanding the Dashboard

The Events Log page displays several sections:

#### **Top Threat Sources**
- Shows IP addresses or sources with the highest risk scores
- Displays number of events and risk score for each
- Helps identify malicious sources

#### **Live Event Feed**
- Real-time list of security events as they occur
- Shows:
  - **Event Type**: Type of threat detected
  - **Platform**: Device/browser information
  - **Timestamp**: When the event occurred
  - **Confidence**: Confidence level of the detection
  - **Action**: Action taken (Allow, Delay, Challenge, Block, etc.)
  - **IP Address**: Source IP address
  - **Reason**: Why the action was taken

#### **Recent Alerts**
- List of recent security alerts
- Shows alert type, severity, and timestamp

#### **Blocked IPs**
- List of IP addresses that have been blocked
- You can unblock IPs from here if needed

### Step 4: Filter Events

Use the **filter buttons** to narrow down events:

1. **Event Type Filter**: Filter by type of event (All, Bot Detection, Suspicious Activity, etc.)
2. **Confidence Filter**: Filter by confidence level (All, High, Medium, Low)
3. **Sort Options**: Sort events by timestamp, confidence, or event type

### Step 5: Real-Time Updates

- Events appear **in real-time** as they occur.
- The page **auto-refreshes** periodically.
- You can also click the **refresh button** to manually update.

### Step 6: View Event Details

1. **Click on an event** in the Live Event Feed (if clickable).
2. View detailed information including:
   - Full signal data
   - Risk assessment
   - Action taken
   - Timestamp

### Step 7: Manage Blocked IPs

If you want to unblock an IP:

1. Go to the **"Blocked IPs"** section.
2. Find the IP address you want to unblock.
3. Click **"Unblock"** (if available).
4. Confirm the action.

---

## Troubleshooting

### Application Won't Start

**Problem**: Double-clicking the exe does nothing or shows an error.

**Solutions**:
1. **Check Windows Defender/Antivirus**: 
   - Temporarily disable or add an exception for the exe
   - Some antivirus software blocks unknown executables

2. **Check Windows Compatibility**:
   - Right-click the exe → Properties → Compatibility
   - Try running in compatibility mode for Windows 10

3. **Check for Missing Dependencies**:
   - Install Microsoft Visual C++ Redistributable if missing
   - Install .NET Framework if required

4. **Run as Administrator**:
   - Right-click the exe → "Run as administrator"

### Cannot Connect to Backend

**Problem**: Application shows "Cannot connect" or API errors.

**Solutions**:
1. **Verify Backend is Running**:
   - Check if the backend server is running on `http://192.168.2.247:3000`
   - Open `http://192.168.2.247:3000/api/health` in a browser
   - Should return: `{"status":"ok","message":"InvisiGate API is running"}`

2. **Check Network Connection**:
   - Ensure your computer can reach the backend server
   - Try pinging the IP: `ping 192.168.2.247`
   - Check firewall settings

3. **Verify Backend URL**:
   - The app connects to `http://192.168.2.247:3000` by default
   - If your backend is at a different address, you may need to reconfigure (contact administrator)

### Login Issues

**Problem**: Cannot login or register.

**Solutions**:
1. **Check Credentials**: 
   - Ensure email and password are correct
   - Check for typos

2. **Check Backend Connection**:
   - See "Cannot Connect to Backend" above
   - Login requires backend to be running

3. **Try Registering Again**:
   - If registration fails, try a different email
   - Ensure password meets requirements (if any)

### No Events Showing in Events Log

**Problem**: Events Log is empty or shows "No events".

**Solutions**:
1. **Select a Site**:
   - Make sure you've selected a site from the dropdown
   - Events are shown per site

2. **Check Site Key**:
   - Verify your test site or website has the correct Site Key
   - Check browser console for errors (F12)

3. **Test the Site**:
   - Interact with your test site or website
   - Wait a few seconds for events to appear
   - Click refresh on the Events Log page

4. **Check Backend**:
   - Ensure backend is running and receiving requests
   - Check backend logs for errors

### Site Key Not Working

**Problem**: Test site shows errors about site key.

**Solutions**:
1. **Verify Site Key**:
   - Go to Sites page in the dashboard
   - Click "View Details" for your site
   - Copy the Site Key again
   - Ensure it matches exactly (no extra spaces, correct prefix `site_`)

2. **Check HTML**:
   - Open test-site.html in a text editor
   - Verify the `data-site-key` attribute has the correct value
   - Ensure quotes are correct: `data-site-key="site_xxxxx"`

3. **Check Backend**:
   - Verify backend is running
   - Check if the site exists in the backend database

### Test Site Not Loading Script

**Problem**: Browser console shows "Failed to load script" or CORS errors.

**Solutions**:
1. **Check Backend URL**:
   - Verify the script URL in test-site.html is correct
   - Should be: `http://192.168.2.247:3000/invisigate-snippet.js`
   - Try opening this URL directly in browser (should show JavaScript code)

2. **Check CORS Settings**:
   - Backend should allow requests from `file://` protocol
   - If using a local server, ensure backend allows that origin

3. **Use Local Server** (Recommended):
   - Instead of opening `file://`, use a local HTTP server:
   - **Python**: `python -m http.server 8000` → Open `http://localhost:8000/test-site.html`
   - **Node.js**: `npx http-server -p 8000` → Open `http://localhost:8000/test-site.html`
   - **VS Code**: Install "Live Server" extension → Right-click `test-site.html` → "Open with Live Server"

### Events Not Appearing in Real-Time

**Problem**: Events take a long time to appear or don't update automatically.

**Solutions**:
1. **Refresh Manually**:
   - Click the refresh button on the Events Log page
   - Wait a few seconds

2. **Check Network**:
   - Ensure stable connection to backend
   - Check for network latency

3. **Select Correct Site**:
   - Make sure you've selected the site that's generating events
   - Events are filtered by site

---

## Quick Reference

### Important URLs

- **Backend API**: `http://192.168.2.247:3000`
- **Health Check**: `http://192.168.2.247:3000/api/health`
- **Snippet Script**: `http://192.168.2.247:3000/invisigate-snippet.js`
- **Decision API**: `http://192.168.2.247:3000/v1/decide`

### Script Integration Template

```html
<script 
    src="http://192.168.2.247:3000/invisigate-snippet.js" 
    data-site-key="YOUR_SITE_KEY_HERE"
    data-api-url="http://192.168.2.247:3000/v1"
    async>
</script>
```

### Common Actions

- **Allow**: Normal user, proceed
- **Delay**: Suspicious, slight delay
- **Challenge**: High risk, require challenge
- **OTP**: Very high risk, require OTP
- **Block**: Critical risk, deny access

---

## Support

For additional help or issues not covered in this guide:

1. **Check Browser Console**: Press `F12` → Console tab for errors
2. **Check Backend Logs**: Review backend server logs
3. **Verify Configuration**: Ensure all URLs and keys are correct
4. **Contact Administrator**: For backend configuration or access issues

---


