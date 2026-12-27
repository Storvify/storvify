-- Bogtypen på de køb, der findes, så de kan beskrives, når bogen er slettet.
UPDATE "orders" SET "template" = "books"."template" FROM "books" WHERE "books"."id" = "orders"."book_id";
