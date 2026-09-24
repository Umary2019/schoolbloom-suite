import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookMarked, BookOpen, Download, Plus, RotateCcw, Search, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { libraryService } from "@/services/libraryService";
import { studentService } from "@/services/studentService";
import { teacherService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { LibraryBook } from "@/types";

export const Route = createFileRoute("/_shell/library")({
  head: () => ({ meta: [{ title: "Library Management — GISS Portal" }] }),
  component: LibraryPage,
});

const blankBook = {
  isbn: "",
  title: "",
  author: "",
  category: "Science" as LibraryBook["category"],
  totalCopies: 10,
  availableCopies: 10,
  shelfLocation: "Section A-1",
};

function LibraryPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "librarian");

  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [bookDialogOpen, setBookDialogOpen] = useState(false);
  const [bookForm, setBookForm] = useState(blankBook);

  // Borrow dialog
  const [borrowDialogOpen, setBorrowDialogOpen] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState("");
  const [borrowerType, setBorrowerType] = useState<"student" | "staff">("student");
  const [borrowerId, setBorrowerId] = useState("");
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  );

  const { data, loading, refresh } = useLiveData(() => {
    const books = libraryService.getBooks();
    const borrowings = libraryService.getBorrowings();
    const students = studentService.getStudents();
    const teachers = teacherService.getTeachers();
    return { books, borrowings, students, teachers };
  });

  const filteredBooks = useMemo(() => {
    if (!data) return [];
    return data.books.filter((b) => {
      const matchQ =
        !q || `${b.title} ${b.author} ${b.isbn}`.toLowerCase().includes(q.toLowerCase());
      const matchCat = !catFilter || b.category === catFilter;
      return matchQ && matchCat;
    });
  }, [data, q, catFilter]);

  function handleAddBook(e: React.FormEvent) {
    e.preventDefault();
    if (!bookForm.title.trim() || !bookForm.author.trim()) {
      toast.error("Title and author are required");
      return;
    }
    const total = Number(bookForm.totalCopies) || 1;
    libraryService.createBook({
      ...bookForm,
      totalCopies: total,
      availableCopies: total,
    });
    toast.success("Book added to library catalogue");
    setBookDialogOpen(false);
    setBookForm(blankBook);
    refresh();
  }

  function handleBorrow(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBookId || !borrowerId) {
      toast.error("Please select a book and borrower");
      return;
    }

    const res = libraryService.borrowBook(selectedBookId, borrowerType, borrowerId, dueDate);
    if (!res.success) {
      toast.error(res.error ?? "Failed to process borrowing");
      return;
    }

    toast.success("Book checked out successfully");
    setBorrowDialogOpen(false);
    setSelectedBookId("");
    setBorrowerId("");
    refresh();
  }

  function handleReturn(borrowingId: string) {
    libraryService.returnBook(borrowingId);
    toast.success("Book returned and inventory updated");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "ISBN",
      "Title",
      "Author",
      "Category",
      "Total Copies",
      "Available Copies",
      "Shelf",
    ];
    const rows = filteredBooks.map((b) => [
      b.isbn,
      b.title,
      b.author,
      b.category,
      b.totalCopies,
      b.availableCopies,
      b.shelfLocation,
    ]);
    downloadCsv("library-catalogue.csv", toCsv(headers, rows));
    toast.success("Catalogue exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Library Management" description="Loading library catalogue…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Management"
        description="Catalogue books, issue loans to students and staff, and monitor returns and copy availability."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedBookId(data.books[0]?.id ?? "");
                    setBorrowerId(data.students[0]?.id ?? "");
                    setBorrowDialogOpen(true);
                  }}
                >
                  <BookMarked className="mr-1.5 size-4" /> Issue Book
                </Button>
                <Button size="sm" onClick={() => setBookDialogOpen(true)}>
                  <Plus className="mr-1.5 size-4" /> Add Book
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <Tabs defaultValue="catalogue" className="space-y-4">
        <TabsList>
          <TabsTrigger value="catalogue" className="flex items-center gap-1.5">
            <BookOpen className="size-4" /> Catalogue ({data.books.length})
          </TabsTrigger>
          <TabsTrigger value="borrowings" className="flex items-center gap-1.5">
            <UserCheck className="size-4" /> Borrowing Logs ({data.borrowings.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalogue" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="relative sm:col-span-2">
                  <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by title, author, or ISBN…"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <SelectField
                  value={catFilter}
                  onChange={setCatFilter}
                  allLabel="All Categories"
                  options={[
                    { value: "Science", label: "Science" },
                    { value: "Mathematics", label: "Mathematics" },
                    { value: "Literature", label: "Literature" },
                    { value: "Social Sciences", label: "Social Sciences" },
                    { value: "Reference", label: "Reference" },
                    { value: "Fiction", label: "Fiction" },
                  ]}
                />
              </div>

              <DataTable
                rows={filteredBooks}
                rowKey={(b) => b.id}
                empty={
                  <EmptyState
                    icon={<BookOpen className="size-10" />}
                    title="No books match search"
                    description="Try changing keywords or adding new books to catalogue."
                  />
                }
                columns={[
                  {
                    header: "Book Title",
                    cell: (b) => (
                      <div>
                        <div className="font-semibold text-foreground">{b.title}</div>
                        <div className="text-xs text-muted-foreground">by {b.author}</div>
                      </div>
                    ),
                  },
                  {
                    header: "ISBN",
                    cell: (b) => <span className="font-mono text-xs">{b.isbn || "—"}</span>,
                  },
                  {
                    header: "Category",
                    cell: (b) => (
                      <span className="rounded bg-muted px-2 py-0.5 text-xs">{b.category}</span>
                    ),
                  },
                  {
                    header: "Shelf Location",
                    cell: (b) => (
                      <span className="font-mono text-xs text-muted-foreground">
                        {b.shelfLocation}
                      </span>
                    ),
                  },
                  {
                    header: "Availability",
                    cell: (b) => (
                      <div className="text-xs">
                        <span
                          className={`font-semibold ${
                            b.availableCopies > 0 ? "text-emerald-700" : "text-destructive"
                          }`}
                        >
                          {b.availableCopies} available
                        </span>{" "}
                        / {b.totalCopies} total
                      </div>
                    ),
                  },
                  {
                    header: "Action",
                    cell: (b) =>
                      canManage && b.availableCopies > 0 ? (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setSelectedBookId(b.id);
                            setBorrowerId(data.students[0]?.id ?? "");
                            setBorrowDialogOpen(true);
                          }}
                        >
                          Issue Copy
                        </Button>
                      ) : null,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="borrowings" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <DataTable
                rows={data.borrowings}
                rowKey={(bor) => bor.id}
                empty={
                  <EmptyState
                    icon={<BookMarked className="size-10" />}
                    title="No active or past borrowings"
                    description="Issue a book to track loan duration and returns."
                  />
                }
                columns={[
                  {
                    header: "Book",
                    cell: (bor) => {
                      const book = data.books.find((b) => b.id === bor.bookId);
                      return book ? (
                        <div>
                          <div className="font-medium text-foreground">{book.title}</div>
                          <div className="text-[11px] text-muted-foreground">{book.isbn}</div>
                        </div>
                      ) : (
                        bor.bookId
                      );
                    },
                  },
                  {
                    header: "Borrower",
                    cell: (bor) => {
                      if (bor.borrowerType === "student") {
                        const st = data.students.find((s) => s.id === bor.borrowerId);
                        return st ? `${st.firstName} ${st.lastName} (Student)` : bor.borrowerId;
                      } else {
                        const tch = data.teachers.find((t) => t.id === bor.borrowerId);
                        return tch ? `${tch.name} (Staff)` : bor.borrowerId;
                      }
                    },
                  },
                  {
                    header: "Borrow Date",
                    cell: (bor) => (
                      <span className="font-mono text-xs">{fmtDate(bor.borrowDate)}</span>
                    ),
                  },
                  {
                    header: "Due Date",
                    cell: (bor) => (
                      <span className="font-mono text-xs">{fmtDate(bor.dueDate)}</span>
                    ),
                  },
                  {
                    header: "Status",
                    cell: (bor) => <StatusBadge status={bor.status} />,
                  },
                  {
                    header: "Action",
                    cell: (bor) =>
                      canManage && bor.status !== "returned" ? (
                        <Button size="xs" variant="outline" onClick={() => handleReturn(bor.id)}>
                          <RotateCcw className="mr-1 size-3" /> Mark Returned
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Returned {fmtDate(bor.returnDate)}
                        </span>
                      ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Book Dialog */}
      <Dialog open={bookDialogOpen} onOpenChange={setBookDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Book to Library Catalogue</DialogTitle>
            <DialogDescription>
              Enter standard bibliographic details, copy count, and shelf location.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddBook} className="space-y-4">
            <div>
              <Label htmlFor="btitle">Book Title *</Label>
              <Input
                id="btitle"
                required
                value={bookForm.title}
                onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="bauth">Author *</Label>
                <Input
                  id="bauth"
                  required
                  value={bookForm.author}
                  onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="bisbn">ISBN Number</Label>
                <Input
                  id="bisbn"
                  placeholder="e.g. 978-0199142835"
                  value={bookForm.isbn}
                  onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Category</Label>
                <SelectField
                  value={bookForm.category}
                  onChange={(v) =>
                    setBookForm({ ...bookForm, category: v as LibraryBook["category"] })
                  }
                  options={[
                    { value: "Science", label: "Science" },
                    { value: "Mathematics", label: "Mathematics" },
                    { value: "Literature", label: "Literature" },
                    { value: "Social Sciences", label: "Social Sciences" },
                    { value: "Reference", label: "Reference" },
                    { value: "Fiction", label: "Fiction" },
                  ]}
                />
              </div>
              <div>
                <Label htmlFor="copies">Total Copies</Label>
                <Input
                  id="copies"
                  type="number"
                  min="1"
                  value={bookForm.totalCopies}
                  onChange={(e) =>
                    setBookForm({ ...bookForm, totalCopies: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label htmlFor="shelf">Shelf / Section</Label>
                <Input
                  id="shelf"
                  value={bookForm.shelfLocation}
                  onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBookDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add to Catalogue</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue Book Dialog */}
      <Dialog open={borrowDialogOpen} onOpenChange={setBorrowDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Book Loan</DialogTitle>
            <DialogDescription>
              Assign a copy of a library book to a student or teacher.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleBorrow} className="space-y-4">
            <div>
              <Label>Select Book</Label>
              <SelectField
                value={selectedBookId}
                onChange={setSelectedBookId}
                options={data.books
                  .filter((b) => b.availableCopies > 0)
                  .map((b) => ({
                    value: b.id,
                    label: `${b.title} (${b.availableCopies} available)`,
                  }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Borrower Type</Label>
                <SelectField
                  value={borrowerType}
                  onChange={(v) => {
                    const t = v as "student" | "staff";
                    setBorrowerType(t);
                    setBorrowerId(
                      t === "student" ? (data.students[0]?.id ?? "") : (data.teachers[0]?.id ?? ""),
                    );
                  }}
                  options={[
                    { value: "student", label: "Student" },
                    { value: "staff", label: "Teacher / Staff" },
                  ]}
                />
              </div>
              <div>
                <Label htmlFor="ddate">Due Date</Label>
                <Input
                  id="ddate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label>Borrower Name</Label>
              {borrowerType === "student" ? (
                <SelectField
                  value={borrowerId}
                  onChange={setBorrowerId}
                  options={data.students.map((s) => ({
                    value: s.id,
                    label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                  }))}
                />
              ) : (
                <SelectField
                  value={borrowerId}
                  onChange={setBorrowerId}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name }))}
                />
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBorrowDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Complete Check-out</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
