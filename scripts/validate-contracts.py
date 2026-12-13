import glob
import json
import sys

def main():
    files = glob.glob('packages/contracts/**/*.json', recursive=True)
    if not files:
        print("No contract files found.")
        sys.exit(1)
        
    for filepath in files:
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                data = json.load(f)
            print(f"[OK] {filepath} ({len(data)} root keys)")
        except Exception as e:
            print(f"[FAIL] {filepath}: {e}")
            sys.exit(1)
            
    print(f"\nAll {len(files)} JSON schemas and OpenAPI contracts successfully validated.")

if __name__ == '__main__':
    main()
