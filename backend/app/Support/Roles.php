<?php

namespace App\Support;

/**
 * Staff roles (PRD section 2). One place to read who may do what; controllers pass these lists to allow().
 * The platform administrator (GGS) is a separate, later piece and is not a tenant role.
 */
final class Roles
{
    public const OWNER = 'owner';
    public const MANAGER = 'manager';
    public const CASHIER = 'cashier';
    public const WAITER = 'waiter';
    public const KITCHEN = 'kitchen';
    public const PICKUP = 'pickup';         // pickup and dispatch staff
    public const STOCK = 'stock';           // stock officer
    public const ACCOUNTANT = 'accountant';

    /** The Geeks Global Solutions platform administrator. Belongs to no business and cannot open any dashboard. */
    public const PLATFORM = 'platform';

    /** Every tenant role a user can hold. */
    public const ALL = [self::OWNER, self::MANAGER, self::CASHIER, self::WAITER, self::KITCHEN, self::PICKUP, self::STOCK, self::ACCOUNTANT];

    /** Roles an invitation can grant. There is one owner, created at sign-up. */
    public const INVITABLE = [self::MANAGER, self::CASHIER, self::WAITER, self::KITCHEN, self::PICKUP, self::STOCK, self::ACCOUNTANT];

    /** Full control of the business. */
    public const MANAGERS = [self::OWNER, self::MANAGER];

    /** Takes orders and runs the kitchen: terminal, tables, tickets and order status. */
    public const FLOOR = [self::OWNER, self::MANAGER, self::CASHIER, self::WAITER, self::KITCHEN];

    /** May read the order list: the floor, pickup staff (ready orders) and the accountant (read only). */
    public const ORDER_READERS = [self::OWNER, self::MANAGER, self::CASHIER, self::WAITER, self::KITCHEN, self::PICKUP, self::ACCOUNTANT];

    /** May confirm a handover with the customer's collection code. */
    public const HANDOVER = [self::OWNER, self::MANAGER, self::CASHIER, self::WAITER, self::KITCHEN, self::PICKUP];

    /** May see the menu and stock counts. */
    public const MENU_READERS = [self::OWNER, self::MANAGER, self::CASHIER, self::WAITER, self::KITCHEN, self::STOCK];

    /** Money views: sales, reconciliation, payments and the audit trail. Read only for the accountant. */
    public const FINANCE = [self::OWNER, self::MANAGER, self::ACCOUNTANT];

    public const LABELS = [
        self::OWNER => 'Owner', self::MANAGER => 'Manager', self::CASHIER => 'Cashier', self::WAITER => 'Waiter', self::KITCHEN => 'Kitchen staff',
        self::PICKUP => 'Pickup and dispatch', self::STOCK => 'Stock officer', self::ACCOUNTANT => 'Accountant', self::PLATFORM => 'Platform administrator',
    ];
}
