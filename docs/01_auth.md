# Authentication

# Endpoints

POST /auth/signup

Request

{
    "name": "john",
    "email": "axy@email.com",
    "password": "78798"
}

Response

Cookie: access-token <jwt>
Cookie: refresh-token <jwt>

###

POST /auth/login

Request

{
    "email": "axy@email.com",
    "password": "78798"
}

Response

Cookie: access-token <jwt>
Cookie: refresh-token <jwt>

###

POST /auth/refresh

Request

Cookie: refresh-token <jwt>

Response


Cookie: access-token <jwt>
Cookie: refresh-token <jwt>
