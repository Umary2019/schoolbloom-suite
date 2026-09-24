import { getDb, mutate, uid, nowIso } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { BookBorrowing, ID, LibraryBook } from "@/types";

export const libraryService = {
  getBooks(): LibraryBook[] {
    return getDb().books;
  },

  createBook(data: Omit<LibraryBook, "id">): LibraryBook {
    const newBook: LibraryBook = { ...data, id: uid("bk") };
    mutate((db) => {
      db.books.push(newBook);
    });
    auditService.log("Book Added", "LibraryBook", `Added book: ${data.title} (${data.isbn})`);
    return newBook;
  },

  updateBook(id: ID, data: Partial<LibraryBook>): void {
    mutate((db) => {
      const idx = db.books.findIndex((b) => b.id === id);
      if (idx !== -1) {
        db.books[idx] = { ...db.books[idx], ...data };
      }
    });
    auditService.log("Book Updated", "LibraryBook", `Updated book ${id}`);
  },

  deleteBook(id: ID): void {
    mutate((db) => {
      db.books = db.books.filter((b) => b.id !== id);
    });
    auditService.log("Book Deleted", "LibraryBook", `Deleted book ${id}`);
  },

  getBorrowings(): BookBorrowing[] {
    return getDb().borrowings;
  },

  borrowBook(
    bookId: ID,
    borrowerType: "student" | "staff",
    borrowerId: ID,
    dueDate: string,
  ): { success: boolean; borrowing?: BookBorrowing; error?: string } {
    const db = getDb();
    const book = db.books.find((b) => b.id === bookId);
    if (!book) return { success: false, error: "Book not found." };
    if (book.availableCopies <= 0) {
      return { success: false, error: "No copies currently available to borrow." };
    }

    const borrowing: BookBorrowing = {
      id: uid("bor"),
      bookId,
      borrowerType,
      borrowerId,
      borrowDate: nowIso().slice(0, 10),
      dueDate,
      status: "borrowed",
    };

    mutate((draft) => {
      const targetBook = draft.books.find((b) => b.id === bookId);
      if (targetBook) {
        targetBook.availableCopies = Math.max(0, targetBook.availableCopies - 1);
      }
      draft.borrowings.unshift(borrowing);
    });

    auditService.log(
      "Book Borrowed",
      "BookBorrowing",
      `Book "${book.title}" borrowed by ${borrowerType} ${borrowerId}`,
    );

    return { success: true, borrowing };
  },

  returnBook(borrowingId: ID, returnDate = nowIso().slice(0, 10), fineAmount?: number): void {
    mutate((db) => {
      const borrowing = db.borrowings.find((b) => b.id === borrowingId);
      if (borrowing) {
        borrowing.status = "returned";
        borrowing.returnDate = returnDate;
        if (fineAmount !== undefined) borrowing.fineAmount = fineAmount;

        const book = db.books.find((b) => b.id === borrowing.bookId);
        if (book) {
          book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
        }
      }
    });

    auditService.log("Book Returned", "BookBorrowing", `Marked borrowing ${borrowingId} returned`);
  },
};
