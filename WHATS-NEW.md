# What's New

Changes to this installation, newest first. The previous instance's changelog was
deliberately not carried over — it is a different shop's history.

## Online Orders, for looking only (2027-01-01)

- New **Online Orders** page under Sell. It shows the website's orders of the last 90 days and the
  bill each one matches: **Billed**, **Probably billed**, **No bill found** or **Not needed**.
- It points out differences in total, items, quantity, price and delivery, a cancelled order whose
  bill still counts, and an order that needs more than is in stock.
- **Nothing can be changed from this page, by anyone, the owner included.** It has no save buttons and no
  links to bills, it keeps nothing in the shop's data, and the database refuses any change from it.
- A bill is certain to match when the website order number is written in an extra line on it, for
  example "Delivery ABS-2026-1234". Otherwise the page compares items, total and date.
- The owner sees it at once. Staff see it after the owner ticks **Online orders** on Users.
- It connects to the website by itself. There is nothing to set up, and the website answers only this
  software. There is no database update.

## Cheques, returns and voids keep the money and stock right (2027-01-01)

Nothing already saved was changed. These rules apply from now on.

- **A cheque that bounces is owed again.** Before, the bill still showed as paid. It stays listed on
  the bill and statement, marked bounced.
- **A customer paying later by cheque** now needs the cheque number and bank, and the cheque goes into
  **Cheques** by itself. Don't add it there a second time. The money reaches Cash or Bank when you
  mark it Cleared.
- **Voiding a bill whose cheque already cleared** takes the money back out of the account it went
  into. A bill with a cleared or bounced cheque can't be edited; void it and make it again.
- **Returns** ask which bill the goods came from. More than was sold on that bill is refused. With no
  bill chosen, more than the customer ever bought asks you first.
- **A bill whose goods came back can't be voided**, so the stock isn't added twice. Return the rest
  instead.
- **Voiding a bill made from a quotation** opens the quotation again.
- **Money a customer paid in advance** (a minus opening balance) now shows as settled on their bills.
- **Add stock:** taking back a wrong entry stops at what is still on the shelf.
- Two people editing, voiding or clearing the same thing at the same moment can't count it twice.

## Add stock without a purchase (2027-01-01)

- **Products**: the stock box has a new choice, **Add stock**. Stock goes up, nothing is added to
  Purchases, and cash, bank, supplier dues and profit stay the same.
- The box now starts on **Choose…** instead of **Return in**, so new stock isn't entered as a return
  by mistake.

## Pakistan time everywhere (2027-01-01)

- The **Activity log** and every other time on the site now show Pakistan time. Before, they were five
  hours behind.
- Anything entered between midnight and 5 AM now shows, and is counted, on the right day and month.
  Nothing saved was changed.

## Cleaner A5 printing, and the full sales report (2027-01-01)

- **Sales report**: every column now prints on A4 and A5. Before, the bill by bill report lost
  **Margin** on A4, and Net sales, Cost, Profit and Margin on A5.
- **Customer statement, stock ledger and other lists**: text now shrinks properly on A5.
- **Bills**: an amount stays on one line, and the totals stay together on one page.

## Pay for an outside item from Cash or Bank on the bill (2027-01-01)

- On a **Custom item**, tick **I paid for this item now** and choose Cash or a bank account. Your cost
  comes out of that account when the bill is saved. Not ticked, no money moves, as before.
- Editing the bill corrects the money, and voiding the bill puts it back. Profit is not affected.

## See and remove the entries behind samples and stock corrections (2026-12-31)

- **Reports**: **See entries** next to **Free samples** and **Stock corrections** lists every entry
  behind the amount: date, item, quantity, cost, and which login made it.
- When an entry was a mistake and another entry undid it, the owner can tick **both** and **remove
  them**, with a reason. Only entries that cancel each other out can go, so stock never changes. The
  Activity log keeps a full record.

## Safer sign-in, stock and cash, and a more accurate profit (2026-12-29)

- **Wrong passwords.** After 5 wrong tries a login is paused for 15 minutes. Sign-ins and wrong tries
  show in the **Activity log**. New passwords need 8 characters.
- **Changing a password signs out** every phone and computer that used the old one. Everyone also has
  to sign in once after this update.
- **The last piece can't be sold twice.** If two people save at the same moment, the second is told
  the stock is short. The same goes for transfers, editing bills, and voiding bills and deleting purchases.
- **Cash & Bank:** withdrawals, transfers and balance adjustments now show in the Activity log with
  who made them.
- **Purchases, Returns and Expenses** have next and previous pages, and the expense total counts
  every expense.
- **Profit** now takes off samples given from the Products page and stock that was broken, lost or
  counted short. Past months change if they had such entries.
- **Returns take back the cost at the time of sale**, not today's cost. This applies to new returns.

## Security update of the web framework (2026-12-28)

- Next.js, the framework the software is built on, moved from 16.2.10 to 16.5.3, which includes
  the security fixes released in between. No page or button changes.
- The new version also fixes the cause of the stuck **Saving…** button, so the workaround
  described below is no longer needed and was removed.

## Saves no longer get stuck on "Saving…" (2026-12-28)

- Fixed: after a save, the button often stayed on **Saving…** and the page kept its old content,
  although the save had worked. It affected payments, settings, expenses and other forms.

## Line amounts and a discount on the bill (2026-12-12)

- The bill form now shows each line's **Amount** (Qty × Rate) as you type.
- New **Discount %** box under the items, on bills and quotations. It takes that percent off
  the whole bill and the **Bill total** updates straight away. Credit, the customer's balance,
  the dashboard and the reports all use the total after discount.
- The printed bill and quotation show **Subtotal** and **Discount (x%)** only when a discount
  was given. Accepting a quotation keeps its discount; editing a bill keeps it too.
- Returns: type the rate after discount, so the customer gets back what they paid.

## Brand sales bill by bill, and payments on each bill (2026-12-12)

- **Sales by brand** now goes down to the bills: click the **bills** link next to a brand, or
  a party on the brand's party list, to see each bill — number, date, party, quantity, sales,
  returns, net, and profit for logins that may see costs. **Show → Bill by bill** does the same
  for every bill. The total always matches the brand's row.
- Each bill now lists **Payments received against this bill** under it: paid at billing, each
  later payment ticked against it, and anything settled from an advance or a return, then
  **Still owing** or **Fully paid**. On screen only; the printed bill is unchanged.
- Fixed: after clicking a brand or party in the sales report, the filter boxes kept showing the
  old choices.

## Choose what each staff login can do on each page (2026-12-12)

- **Users** now has separate ticks under **Billing**: **Make bills**, **Edit bills** and **Void
  bills** (plus **Old bills**, as before). Staff who had Billing keep making and editing bills;
  voiding stays off until the owner ticks it.
- The same for seven more pages: **Products / Stock**, **Purchases**, **Customer Credit**,
  **Suppliers**, **Cheques**, **Cash & Bank** and **Expenses**. For example, a person can take
  customer payments but not add customers, or add expenses but not void them. With only the page
  ticked, they can look but not change anything.
- Staff keep everything they could do before. Things only the owner could do can now be given
  to staff, and start off: **Void bills**, **Delete products**, **Import products** and **Hide
  customers**. Deleting a customer for good stays with the owner.
- Staff who can't make bills no longer see **Accept — make bill** on a quotation.

## Sales by brand and by party (2026-12-12)

- **Reports → Print → Sales by brand / Sales by party**: pick dates and see each brand's sales,
  or each customer's — bills, quantity, sales, returns, net sales and share, plus cost, profit
  and margin for logins that may see costs. Click a brand to see who bought it, or a party to
  see what brands they bought. Prints on the letterhead.

## Staff permissions, old bills, stock ledger by brand (2026-12-05)

- **Staff permissions** (Owner): on **Users**, tick which pages each staff login can open —
  Billing, Purchases, Reports, Cash & Bank and the rest — plus **See cost prices & profit**.
  Unticked pages leave the menu and are refused by the system. Existing staff keep exactly what
  they had. Changes (and switching a login off) apply on the person's next click.
- **Old bills**: Billing → **+ Old bill** types in a paper bill from before the system. It takes
  nothing out of stock. Choose **Counts in accounts** (customer balance and reports, like a
  normal bill) or **Record only** (kept for reference, counts nowhere). The paper's bill number
  is saved, shown as **OLD** in the list, and searchable.
- **Import old bills from Excel**: Billing → **Import old bills**. One row per item, rows with the
  same old bill number make one bill. New customers are added for you, unmatched product codes
  become free-text lines, and bills already entered are skipped. Check the preview, then Import;
  **Undo** removes a wrong file.
- **Stock ledger by brand and model**: Stock → **Stock ledger**. Pick a brand, then a model or
  product, location and dates: a summary per product, then each product's in/out history with a
  running balance. Prints on the letterhead.

## Opening stock per location (2026-12-01)

- **New product**: with more than one stock location, opening stock has a box per place —
  e.g. Shop 50 and Warehouse 500 — saved together as the opening count.
- **Excel import**: the template now has a stock column per location (*Shop stock*,
  *Warehouse stock*), so one row holds the stock for every place. Older files using a
  `location` column still work.

## Stock in more than one place: Shop, Warehouse… (2026-11-30)

- **Stock locations** (Owner): add your warehouse — or any other place you keep stock — under
  **Categories → Stock locations**. Everything you had before is in **Shop**; nothing changes
  until you add a second location.
- **Transfers**: move stock between locations, with a numbered slip to print and send with
  the goods. Your total stock never changes — only where it is.
- **Bills** choose **Sell from** (Shop by default). If it's short there, the warning says where
  else the stock is. **Purchases** choose **Receive into**, **returns** where the goods go back,
  and stock adjustments which location they're in.
- **Products** show the stock in each place (*Shop 40 · Warehouse 260*) with a Location filter;
  **Reports** and the stock export show stock and its value per location.
- **Excel import** has an optional **location** column (blank = Shop).
- Fixed: editing or deleting a purchase now restores each product's previous cost. Since
  October, a deleted purchase's cost could stay on as the product's latest cost.

## Import products from Excel; brand, model & specification (2026-11-30)

- **Import from Excel** (Owner): Products → Import from Excel. Download the template, fill
  it, upload it, and check every row in a preview — New, Skip (already exists) or Problem with
  the Excel row number — before anything is saved. Missing categories, brands and colors are
  created; existing products are never changed. Everything is saved together or not at all.
- **Undo an import**: uploaded the wrong file? Undo it right after, or later from **Recent
  imports**. It removes exactly what that import added — refused if any of its products have
  been used on a bill, quotation, purchase or return since.
- Products now have a **Brand**, **Model** and **Specification**. Brands are kept as a list
  under Categories. Brand and model print on bills, challans and quotations, and appear in
  search, the product picker, reports and exports. Products can be filtered by brand.
- "Variant / brand" on the product form is now just **Variant**.
- Reports now tell products of the same category apart (they used to show only "Grinder").
- Purchase details now show each product's full description and color.

## Earlier changes (2026-10 – 2026-11)

Categories with their own units, decimal quantities, stock per color, quotations, applying
account payments to the oldest bills, and purchase orders. *(Added here retroactively; these
shipped before this changelog was kept up to date.)*

## Setup (2026-08-22)

- First install. Inventory, billing, customer udhaar, supplier payables, cash and bank
  tracking, expenses and the income statement are all in place.
- Loaded with **demo data** — every product, customer, supplier and bill in the system
  right now is invented, so the software can be tried out before any real figures go in.
