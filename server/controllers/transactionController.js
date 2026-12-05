// Import the PostgreSQL database connection
import { pool } from "../database/db.js";

// ==========================================
// CREATE TRANSACTION
// ==========================================

export async function createTransaction(req, res, next) {
    try {
        // 1. Get transaction information from the request
        const {
            category_id,
            amount,
            type,
            description,
            transaction_date
        } = req.body ?? {};

        // 2. Validate the category ID
        const categoryId = Number(category_id);

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid category ID."
            });
        }

        // 3. Validate the transaction amount
        const transactionAmount = Number(amount);

        if (
            amount === undefined ||
            amount === null ||
            (typeof amount === "string" && !amount.trim()) ||
            !Number.isFinite(transactionAmount) ||
            transactionAmount <= 0 ||
            transactionAmount >= 10000000000 ||
            Math.abs(transactionAmount * 100 -
                Math.round(transactionAmount * 100)) > 0.0000001
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid amount with up to two decimal places."
            });
        }

        // 4. Validate the transaction type
        const cleanType =
            typeof type === "string" ? type.trim().toLowerCase() : "";

        if (!["income", "expense"].includes(cleanType)) {
            return res.status(400).json({
                success: false,
                message: "Transaction type must be income or expense."
            });
        }

        // 5. Validate the description
        if (description != null && typeof description !== "string") {
            return res.status(400).json({
                success: false,
                message: "Description must be text."
            });
        }

        const cleanDescription =
            typeof description === "string"
                ? description.trim() || null
                : null;

        // 6. Validate the transaction date
        let transactionDate = null;

        if (transaction_date !== undefined &&
            transaction_date !== null &&
            transaction_date !== "") {

            if (
                typeof transaction_date !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid date in YYYY-MM-DD format."
                });
            }

            const parsedDate = new Date(
                `${transaction_date}T00:00:00.000Z`
            );

            if (
                Number.isNaN(parsedDate.getTime()) ||
                parsedDate.toISOString().slice(0, 10) !== transaction_date
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid transaction date."
                });
            }

            transactionDate = transaction_date;
        }

        // 7. Get the logged-in user's ID
        const userId = req.session.user.id;

        // 8. Save the transaction in PostgreSQL
        const result = await pool.query(
            `INSERT INTO transactions (
                user_id,
                category_id,
                amount,
                type,
                description,
                transaction_date
            )
            SELECT $1, $2, $3, $4, $5,
                   COALESCE($6::date, CURRENT_DATE)
            FROM categories
            WHERE id = $2
            AND user_id = $1
            AND type = $4
            RETURNING id, user_id, category_id, amount,
                      type, description, transaction_date,
                      created_at, updated_at`,
            [
                userId,
                categoryId,
                transactionAmount,
                cleanType,
                cleanDescription,
                transactionDate
            ]
        );

        // 9. Check whether the category exists and matches
        if (result.rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid category or category type does not match the transaction."
            });
        }

        // 10. Return the successful response
        return res.status(201).json({
            success: true,
            message: "Transaction created successfully.",
            transaction: result.rows[0]
        });

    } catch (error) {
        // Pass unexpected errors to Express error handling
        next(error);
    }
}

