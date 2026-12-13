"""
Probe PostgreSQL 18 on port 3000 and 5432 to test connection and PostGIS availability.
"""
import sys
import psycopg2

def test_conn(port, user, password, db):
    print(f"Attempting connection to port {port}, db={db}, user={user}...")
    try:
        conn = psycopg2.connect(
            host="127.0.0.1",
            port=port,
            user=user,
            password=password,
            database=db,
            connect_timeout=3
        )
        cur = conn.cursor()
        cur.execute("SELECT version();")
        ver = cur.fetchone()[0]
        print(f"  [CONNECTED] {ver}")
        
        cur.execute("SELECT * FROM pg_available_extensions WHERE name = 'postgis';")
        ext = cur.fetchone()
        if ext:
            print(f"  [POSTGIS EXTENSION FOUND]: {ext}")
            cur.execute("SELECT extversion FROM pg_extension WHERE extname = 'postgis';")
            installed = cur.fetchone()
            if installed:
                print(f"  [POSTGIS INSTALLED & ACTIVE]: version {installed[0]}")
            else:
                print("  [POSTGIS AVAILABLE BUT NOT CREATED IN DATABASE]")
        else:
            print("  [POSTGIS NOT FOUND IN pg_available_extensions]")
            
        cur.close()
        conn.close()
        return True
    except Exception as e:
        print(f"  [FAILED]: {e}")
        return False

if __name__ == "__main__":
    # Test combinations
    success = False
    for port in [3000, 5432]:
        for user in ["postgres", "aazhi_admin"]:
            for pwd in ["postgres", "password", "root", "admin", "Password123!"]:
                for db in ["postgres", "aazhi_marine"]:
                    if test_conn(port, user, pwd, db):
                        success = True
                        break
                if success: break
            if success: break
        if success: break

    if not success:
        print("\nSUMMARY: No password matched or connection rejected on native PostgreSQL.")
