// Package db holds the shared connection pool and the migrations.
package db

import (
	"context"
	"database/sql"
	"embed"
	"errors"
	"io/fs"
	"os"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"
)

//go:embed migrations/*.sql
var migrationFiles embed.FS

// Pool returns the process-wide pool, created on first use. Creating it does not
// connect, so a cold database does not block start-up.
var Pool = sync.OnceValues(func() (*pgxpool.Pool, error) {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		return nil, errors.New("DATABASE_URL is required")
	}
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, err
	}
	cfg.MaxConns = 10
	// A new connection to a distant database costs several round trips, so keep it.
	// (next dev runs one process per route, each with its own small pool.)
	cfg.MaxConnIdleTime = 4 * time.Minute
	cfg.ConnConfig.ConnectTimeout = 10 * time.Second
	// Works through Neon's transaction-mode pooler, which drops prepared statements.
	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
	return pgxpool.NewWithConfig(context.Background(), cfg)
})

// Migrate applies the embedded migrations while holding a Postgres advisory lock.
// url should be a direct (unpooled) connection string.
func Migrate(ctx context.Context, url string) error {
	conn, err := sql.Open("pgx", url)
	if err != nil {
		return err
	}
	defer conn.Close()

	files, err := fs.Sub(migrationFiles, "migrations")
	if err != nil {
		return err
	}
	locker, err := lock.NewPostgresSessionLocker()
	if err != nil {
		return err
	}
	provider, err := goose.NewProvider(goose.DialectPostgres, conn, files, goose.WithSessionLocker(locker))
	if err != nil {
		return err
	}
	_, err = provider.Up(ctx)
	return err
}
