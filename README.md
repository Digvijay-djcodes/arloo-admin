# ARLO Admin Portal

A production-oriented administrative dashboard built for managing operations in a zone-based poultry ordering and distribution platform. The application enables administrators to monitor orders, manage pricing, oversee business entities, and perform operational workflows through a scalable and responsive web interface.

---

## Overview

ARLO Admin Portal serves as the centralized administration platform for managing poultry order fulfillment operations across multiple zones, shops, and restaurants. The system is designed with a modular architecture, reusable UI components, and scalable data models to support future backend expansion and enterprise-grade operational workflows.

---

Changes that this portal needs in the shop app, driver app and server: [docs/required-changes.md](docs/required-changes.md).

---

## Key Features

### Order Management

* Real-time live order monitoring
* Order status lifecycle tracking
* Order confirmation and rejection workflows
* Delivery assignment management
* Delivered and cancelled order history
* Advanced order search and filtering
* Revenue and operational KPI tracking

### Order History Analytics

* Date range filtering
* Status-based filtering
* Product-wise filtering
* Shop-wise filtering
* Payment method filtering
* Dynamic KPI calculations
* Revenue aggregation
* CSV export support
* Pagination support

### Pricing Management

* Daily poultry rate management
* Historical pricing records
* Product-specific pricing workflows
* Rate history tracking

### Business Management

* Shops and restaurants management
* Zone administration
* Administrative user management
* Profile management

---

## Technology Stack

### Frontend

* React.js
* TypeScript
* Vite

### Backend Integration

* Firebase Authentication
* Cloud Firestore

### UI & Styling

* CSS3
* Responsive Design
* Lucide React Icons

### Development Tools

* Git
* GitHub
* Visual Studio Code

---

## Implemented Modules

| Module              | Status      |
| ------------------- | ----------- |
| Dashboard           | Implemented |
| Live Orders         | Implemented |
| Order History       | Implemented |
| Daily Rates         | Implemented |
| Rate History        | Implemented |
| Shops & Restaurants | Implemented |
| Profile Management  | Implemented |

---

## Order Workflow

```text
PLACED
   ↓
CONFIRMED
   ↓
DELIVERY_ASSIGNED
   ↓
OUT_FOR_DELIVERY
   ↓
DELIVERED
```

Cancelled orders are tracked separately with rejection reasons and operational metadata.

---

## Major Implementations

### Live Orders

* Dynamic order cards
* Search and filtering
* Delivery assignment workflow
* Status management
* Operational action handling
* Responsive table design

### Order History

* Custom date range filtering
* Relative date filtering
* Revenue calculations
* Multi-parameter filtering
* Recent-first order sorting
* KPI dashboard cards
* Export functionality
* Empty-state handling

### Firebase Integration

* Authentication workflows
* Firestore data retrieval
* Session management
* Error handling
* Admin authorization

---

## Architecture Highlights

* Component-based architecture
* Reusable UI components
* TypeScript-first development
* Modular service layer
* Firebase abstraction layer
* Scalable folder structure
* Future backend migration readiness
* Responsive admin dashboard design

---

## Project Structure

```text
src/
├── components/
├── pages/
├── services/
├── hooks/
├── data/
├── firebaseSets/
├── navigation/
├── styles/
├── types/
└── utils/
```
