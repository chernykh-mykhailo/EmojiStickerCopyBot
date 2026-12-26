from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator


class Settings(BaseSettings):
    bot_token: str = Field(..., alias="BOT_TOKEN")
    database_url: str = Field("sqlite+aiosqlite:///bot.db", alias="DATABASE_URL")
    log_level: str = Field("INFO", alias="LOG_LEVEL")
    default_locale: str = Field("uk", alias="DEFAULT_LOCALE")
    # Telegram id of the owner, who may call /stats; 0 means nobody
    admin_id: int = Field(0, alias="ADMIN_ID")
    # Mini App is off until a public HTTPS address is set
    webapp_url: str = Field("", alias="WEBAPP_URL")
    webapp_port: int = Field(8090, alias="WEBAPP_PORT")
    # The bot that rotates emojis in the Premium status; empty hides its button
    status_bot: str = Field("ChangeEmojiBot", alias="STATUS_BOT")

    @field_validator("admin_id", mode="before")
    @classmethod
    def empty_admin_id(cls, value):
        return value or 0  # "ADMIN_ID=" must not stop the bot from starting

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        protected_namespaces=(),
    )


config = Settings()
