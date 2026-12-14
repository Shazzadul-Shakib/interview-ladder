// Command migrate applies the database migrations.
package main

import (
	"cmp"
	"context"
	"log"
	"os"

	"interview-ladder/internal/db"
)

func main() {
	url := cmp.Or(os.Getenv("DATABASE_URL_UNPOOLED"), os.Getenv("DATABASE_URL"))
	if url == "" {
		log.Fatal("DATABASE_URL is required")
	}
	if err := db.Migrate(context.Background(), url); err != nil {
		log.Fatalf("migrate: %v", err)
	}
	log.Print("migrations applied")
}
