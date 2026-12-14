// Command migrate applies the database migrations and loads the question bank.
package main

import (
	"cmp"
	"context"
	"log"
	"os"

	"github.com/jackc/pgx/v5"

	"interview-ladder/internal/content"
	"interview-ladder/internal/db"
)

func main() {
	url := cmp.Or(os.Getenv("DATABASE_URL_UNPOOLED"), os.Getenv("DATABASE_URL"))
	if url == "" {
		log.Fatal("DATABASE_URL is required")
	}
	ctx := context.Background()
	if err := db.Migrate(ctx, url); err != nil {
		log.Fatalf("migrate: %v", err)
	}
	log.Print("migrations applied")
	conn, err := pgx.Connect(ctx, url)
	if err != nil {
		log.Fatalf("seed: %v", err)
	}
	defer conn.Close(ctx)
	n, err := content.Seed(ctx, conn)
	if err != nil {
		log.Fatalf("seed: %v", err)
	}
	log.Printf("%d questions loaded", n)
}
