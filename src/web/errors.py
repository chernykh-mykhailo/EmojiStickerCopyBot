class ApiError(Exception):
    """An error that is returned to the client as JSON"""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status
