# Jet-A1 FuelFlow

Dynamic Aviation Fuel Inventory and Monitoring System featuring live animated SVG storage tanks, operational bowsers, flowing transfer pipelines, threshold alerts, a dedicated TV wallboard display, role-based access, and traceable audit logging.

## Key Features
- **Dynamic Vendor Tanks (No Fixed Cap):** Individual animated liquid tanks for Lubcon, Octavus, and Airfield that auto-scale to any allocation size.
- **Operational Bowsers:** Live graphical tankers for Mercedes Bowser (`33,000 L`) and Volvo Bowser (`10,000 L`) showing current stock, usable fuel, remaining capacity, and dead stock limit lines.
- **Animated Fuel Transfers:** Smooth real-time pipeline flow showing fuel draining from a vendor tank and filling the receiving bowser.
- **Threshold Alerts:**
  - Flashing **Yellow Alert** when total stock hits or drops below Re-order Level (`100,000 L` default) instructing staff to send a signal to HQ.
  - Flashing **Red Alert** when a bowser hits its dead stock limit (`2,000 L` Mercedes / `1,000 L` Volvo).
- **Live TV Wallboard (`tv.html`):** Drag onto a TV/secondary display for instant real-time updates via `BroadcastChannel`.
- **Roles, Audit Trail & Reports:** Admin (`PIN: 1234`), Operator (`PIN: 2222`), and Viewer modes; full reconciliation summary; CSV/JSON exports; printable and WhatsApp-ready summary reports.

## Local Setup & Deployment
- Open `index.html` with VS Code Live Server (ES Modules require HTTP, not `file://`).
- Deploy on Render as a **Static Site** with **Build Command** blank and **Publish Directory** set to `.`.

## Author
Solomon Oluwadunsin Falabake