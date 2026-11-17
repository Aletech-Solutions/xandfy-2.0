# Backend Tests

## Running Tests

### Inside Docker Container
```bash
docker exec -it xandfy-backend bash
cd /app
chmod +x run_tests.sh
./run_tests.sh
```

### Locally
```bash
cd backend
pip install -r test_requirements.txt
pytest tests/ -v
```

## Test Coverage

- ✅ User registration (success, duplicate username, duplicate email)
- ✅ User login (success, wrong password, non-existent user)
- ✅ Protected endpoints (with/without token)
- ✅ JWT token generation and validation

## Expected Output

All tests should pass:
```
tests/test_auth.py::test_register_success PASSED
tests/test_auth.py::test_register_duplicate_username PASSED
tests/test_auth.py::test_register_duplicate_email PASSED
tests/test_auth.py::test_login_success PASSED
tests/test_auth.py::test_login_wrong_password PASSED
tests/test_auth.py::test_login_nonexistent_user PASSED
tests/test_auth.py::test_protected_endpoint_without_token PASSED
tests/test_auth.py::test_protected_endpoint_with_token PASSED
```
