# Telegram Budget Bot 🤖💬

This guide helps you set up a **100% free, private personal budgeting chatbot** on Telegram. Whenever you pay via GPay or spend money, simply send a message to your private Telegram bot (e.g., `150 Chai`), and it will instantly write it to your expenses tracker Google Sheet and message you back a success receipt!

No local computer servers, no terminal tools, and no manual downloads are required. It operates entirely serverless inside your Google account.

---

## 🛠️ Step 1: Create your Bot in 15 seconds via BotFather

1.  Open the **Telegram** app on your phone or computer.
2.  Search for **`@BotFather`** in the search bar (look for the official bot with a blue verification checkmark).
3.  Click **Start** and send the command:
    `/newbot`
4.  Answer the 2 quick questions from BotFather:
    *   **Choose a name for your bot:** e.g., `My Budget Assistant`
    *   **Choose a username ending in "bot":** e.g., `sriram_budget_bot` (must be unique).
5.  **BotFather will instantly reply with a success message containing your HTTP API Token** (e.g., `123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ`).
6.  **Copy this Token.**

---

## 💻 Step 2: Set up your Google Sheets Apps Script

1.  Open your Google Sheets expenses tracker.
2.  Go to **Extensions > Apps Script** from the top menu.
3.  **Delete all default placeholder code** inside the editor.
4.  Copy the entire contents of **[apps-script-telegram.js](apps-script-telegram.js)** and paste it into the editor.
5.  At the very top of the script (around line 16), replace `"YOUR_TELEGRAM_BOT_TOKEN"` with your **copied token** inside the quotes:
    ```javascript
    var BOT_TOKEN = "YOUR_TELEGRAM_BOT_TOKEN"; // Paste your token here
    ```
6.  Click the **Save (floppy disk)** icon.
7.  Click **Deploy (top right) > New deployment**.
8.  Under "Select type" (gear icon), select **Web app**.
9.  Set the following details:
    *   **Description:** `Telegram Webhook`
    *   **Execute as:** `Me (your-email@gmail.com)`
    *   **Who has access:** `Anyone` *(Crucial so Telegram can send messages to it)*
10. Click **Deploy**, authorize permissions (click *Advanced* and *Go to Untitled Project (unsafe)* if prompted), and **COPY the Web App URL** (ends in `/exec`).

---

## 🔗 Step 3: Register your Webhook in 1 click!

To link your Telegram bot to your Google Sheet, we just need to register your Web App URL as a Webhook with Telegram.

1.  Open a new tab in your browser.
2.  Construct this link by replacing `<YOUR_BOT_TOKEN>` with your copied Telegram token, and `<YOUR_WEBAPP_URL>` with your copied Google Web App URL:
    `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=<YOUR_WEBAPP_URL>&drop_pending_updates=true`
    
    *Example of what the finished URL looks like:*
    `https://api.telegram.org/botYOUR_TELEGRAM_BOT_TOKEN/setWebhook?url=https://script.google.com/macros/s/YOUR_WEBAPP_URL/exec&drop_pending_updates=true`
3.  Paste the URL into your browser's address bar and hit **Enter**.
4.  **Result:** You will see a success message on your screen:
    `{"ok":true,"result":true,"description":"Webhook was set"}`
    
🎉 **Your Telegram Bot is now live and linked directly to your Google Sheet!**

---

## 🔮 Step 4: Start Chatting & Syncing!

Search for your bot's username (e.g. `@sriram_budget_bot`) inside Telegram, click **Start**, and send your first expense! Try sending these messages to see the parsing heuristics in action:

*   `150 Chai` ➔ *Logs ₹150 for 'Chai' under 'Food' (Expense)*
*   `spent 350 on petrol` ➔ *Logs ₹350 for 'Petrol' under 'Petrol' (Expense)*
*   `1200 Amazon t-shirt` ➔ *Logs ₹1200 for 'Amazon T-shirt' under 'Shopping' (Expense)*
*   `income 85000 payroll` ➔ *Logs ₹85000 for 'Payroll' under 'Salary' (Income)*
*   `Spent 450.50 on dinner with swiggy` ➔ *Logs ₹450.50 for 'Dinner With Swiggy' under 'Dining Out' (Expense)*

The bot will immediately reply with a beautiful success receipt:

```text
✅ Recorded successfully!
━━━━━━━━━━━━━━━━━━
📅 Date: 2026-05-23
💵 Amount: ₹150.00
📝 Desc: Chai
🏷️ Category: Food (🔻 Expense)
━━━━━━━━━━━━━━━━━━
Inserted at the top of your Transactions sheet!
```

---

### 🎨 Keyword Configuration (Optional)
If you want to edit or add keywords that map your descriptions to specific sheet categories, open **[apps-script-telegram.js](apps-script-telegram.js)** and modify the `CATEGORIES` list at the very top. For example, adding `"zomato"` to the `"Dining Out"` array will ensure any text containing "zomato" gets tagged as Dining Out. Save, click *Deploy > Manage deployments*, edit, and click *Deploy* to push your updates live!

---

## 🚀 Future Improvements (TODO)

*   [ ] **Weekly spending digests:** Use Apps Script's Time-Driven triggers to run a weekly aggregation script. Compute total spending by category for the last 7 days and push a beautiful summary message directly to your Telegram chat.
*   [ ] **Monthly email backups:** Configure a monthly background trigger that compiles the entire spreadsheet database into a CSV format and emails it to you (using `MailApp.sendEmail`) on the 1st of every month.

