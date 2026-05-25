# Technical Architecture - Telegram Budget Bot 🤖📐

This document outlines the serverless, zero-cost, and real-time architecture designed for the **Telegram Budget Bot**. The system uses a client-to-cloud webhook model that connects a Telegram chat directly to a Google Sheet database.

---

## 🏗️ Architectural Flow Diagram

The diagram below visualizes how a simple WhatsApp/Telegram message flows through the API gateway, triggers the serverless webhook, undergoes data transformations, and updates your sheet in real-time:

```mermaid
graph TD
    %% User Tier
    subgraph User Tier ["📱 User Interface"]
        A["WhatsApp / Telegram App
        (Natural text input)"]
    end

    %% Gateway Tier
    subgraph Gateway Tier ["⚡ API Gateways & Webhooks"]
        B["Telegram Bot API
        (Secure HTTPS payload wrapper)"]
    end

    %% Compute Tier
    subgraph Compute Tier ["☁️ Google Cloud Serverless Compute"]
        C["Google Apps Script Gateway
        (doPost Entrypoint)"]
        
        subgraph Pipeline ["⚙️ Data Ingestion Pipeline"]
            D["1. Cache Engine (CacheService)
            (De-duplication filter)"]
            
            E["2. Natural Language Parser
            (Amount/Description/Type extractor)"]
            
            F["3. Auto-Categorizer Engine
            (Direct Mention / Regex Word Boundary checks)"]
            
            G["4. Typo-Tolerant Sheet Selector
            (Transactions tab matching)"]
            
            H["5. Table Log Manipulator
            (Insert row at Row 2 & setValues)"]
        end
        
        I["6. Outbound Fetch Engine
        (UrlFetchApp.fetch)"]
    end

    %% Database Tier
    subgraph Database Tier ["📊 Database / Storage"]
        J[("Google Sheets File
        (Transactions Tab)")]
    end

    %% Connections
    A -->|1. Send text e.g., '150 Chai'| B
    B -->|2. Webhook HTTPS POST JSON| C
    C --> D
    D -->|If New| E
    D -->|If Duplicate| C
    E --> F
    F --> G
    G --> H
    H -->|3. Shift down & Insert row| J
    H --> I
    I -->|4. HTTPS POST sendMessage| B
    B -->|5. Deliver Invoice Receipt| A

    %% Styling
    style A fill:#1e293b,stroke:#38bdf8,stroke-width:2px,color:#fff
    style B fill:#0f172a,stroke:#3b82f6,stroke-width:2px,color:#fff
    style C fill:#0f172a,stroke:#a855f7,stroke-width:2px,color:#fff
    style D fill:#1e293b,stroke:#f59e0b,stroke-width:1px,color:#fff
    style E fill:#1e293b,stroke:#10b981,stroke-width:1px,color:#fff
    style F fill:#1e293b,stroke:#10b981,stroke-width:1px,color:#fff
    style G fill:#1e293b,stroke:#10b981,stroke-width:1px,color:#fff
    style H fill:#1e293b,stroke:#10b981,stroke-width:1px,color:#fff
    style I fill:#0f172a,stroke:#a855f7,stroke-width:2px,color:#fff
    style J fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#fff
```

---

## 🧩 Detailed Component Specifications

### 1. Ingestion Interface (Client Tier)
*   **Source:** Telegram Messenger.
*   **Trigger:** Natural language texting (e.g. `Spent 350 on petrol` or `Income 85000 salary`).
*   **Payload Format:** Encrypted TLS HTTPS POST containing a structured JSON message event from Telegram's servers.

### 2. API Gateway (Telegram Bot API)
*   **Protocol:** Webhook.
*   **Target:** `setWebhook` API binding Google Apps Script URL.
*   **Role:** Safely handles connection persistence, guarantees secure TLS message delivery, and routes JSON events to your script.

### 3. Serverless Compute Engine (Google Apps Script)
Runs inside your Google account completely serverless and free of cost.
*   **Entrypoint (`doPost`):** Receives the POST payload.
*   **Deduplication Engine (`CacheService`):**
    *   *Problem:* Telegram retries sending messages if the script takes >5 seconds, logging entries 7-8 times.
    *   *Fix:* Reads Telegram's unique `update_id` and checks the script cache. If it already exists, skips execution. Otherwise, saves it for 10 minutes.
*   **Heuristic Text Parser:**
    *   Extracts numerical amounts (`\b[0-9]+(?:\.[0-9]+)?\b`).
    *   Extracts Descriptions by stripping amounts and connecting words (like *spent on*, *paid for*, *rs*, *₹*).
    *   Identifies Transaction Type (Expense/Income) based on transaction terms (like *credited*, *stipend*, *received*).
*   **Advanced Categorizer:**
    *   *Direct Mention Checker:* Loops through 22 custom sheet categories (e.g. `Electricity`, `Doctor`, `Petrol`). If it finds a category explicitly mentioned in your text, it maps to it directly.
    *   *Keyword Boundary Checker:* Uses word boundary RegExes (`\b`) for keywords of length 3 or less (like `cc`, `vi`, `lmt`) to completely prevent substring false-positives (e.g. `dividends` matching `vi` carrier).
*   **Table Log Manipulator (`SpreadsheetApp`):**
    *   *Fuzzy Finder:* Case-insensitively locates `"Transactions"` or `"Trnsactions"` sheets.
    *   *Shifting Inserter:* Calls `insertRowBefore(2)` to create a new blank row under the headers, shifting all existing history down. Writes values to Row 2 range.
*   **Response Sender (`UrlFetchApp`):**
    *   Sends a POST back to Telegram's `sendMessage` API with Markdown formatting.

### 4. Database (Google Sheets)
*   **Table Layout:** Predefined columns in Row 1: `Date`, `Description`, `Category`, `Type`, `Amount`, `Amount (Clean)`.
*   **Storage Model:** Rows are stacked dynamically in descending order (newest at Row 2, oldest at the bottom).
