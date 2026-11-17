#!/bin/bash

# Install test dependencies
pip install -r test_requirements.txt

# Run tests with verbose output
pytest tests/ -v --tb=short

# Cleanup test database
rm -f test.db
