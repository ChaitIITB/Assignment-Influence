"""
Database connection and configuration
MongoDB with Motor (async driver)
"""

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import ConnectionFailure
from loguru import logger
from app.core.config import settings

# Global database variables
client: AsyncIOMotorClient = None
database = None


async def connect_to_database():
    """Create database connection"""
    global client, database
    
    try:
        logger.info(f"Connecting to MongoDB at {settings.MONGODB_URL}")
        client = AsyncIOMotorClient(settings.MONGODB_URL)
        
        # Test the connection
        await client.admin.command('ping')
        
        database = client[settings.DATABASE_NAME]
        
        # Create indexes
        await create_indexes()
        
        logger.info(f"✅ Connected to MongoDB database: {settings.DATABASE_NAME}")
        
    except ConnectionFailure as e:
        logger.error(f"❌ Failed to connect to MongoDB: {e}")
        raise e
    except Exception as e:
        logger.error(f"❌ Database connection error: {e}")
        raise e


async def close_database_connection():
    """Close database connection"""
    global client
    
    if client:
        client.close()
        logger.info("📥 Database connection closed")


async def get_database():
    """Get database instance"""
    global database
    return database


async def create_indexes():
    """Create database indexes for better performance"""
    global database
    
    if not database:
        return
    
    try:
        # User collection indexes
        await database.users.create_index("email", unique=True)
        await database.users.create_index("created_at")
        await database.users.create_index("linkedin_profile.profile_id")
        
        # Content collection indexes
        await database.content.create_index([("user_id", 1), ("created_at", -1)])
        await database.content.create_index("status")
        await database.content.create_index("scheduled_for")
        await database.content.create_index("published_at")
        
        # Analytics collection indexes
        await database.analytics.create_index([("user_id", 1), ("date", -1)])
        await database.analytics.create_index("content_id")
        
        logger.info("✅ Database indexes created successfully")
        
    except Exception as e:
        logger.error(f"❌ Error creating indexes: {e}")


# Database utility functions
class DatabaseUtils:
    
    @staticmethod
    async def health_check():
        """Check database health"""
        try:
            global client
            await client.admin.command('ping')
            return True
        except Exception:
            return False
    
    @staticmethod
    async def get_collection_stats():
        """Get database collection statistics"""
        try:
            global database
            
            stats = {}
            collections = await database.list_collection_names()
            
            for collection_name in collections:
                collection = database[collection_name]
                count = await collection.count_documents({})
                stats[collection_name] = count
            
            return stats
            
        except Exception as e:
            logger.error(f"Error getting collection stats: {e}")
            return {}
    
    @staticmethod
    async def create_collection_if_not_exists(collection_name: str):
        """Create collection if it doesn't exist"""
        try:
            global database
            
            collections = await database.list_collection_names()
            if collection_name not in collections:
                await database.create_collection(collection_name)
                logger.info(f"Created collection: {collection_name}")
            
        except Exception as e:
            logger.error(f"Error creating collection {collection_name}: {e}")


# Export database instance getter
async def get_db():
    """Dependency to get database instance"""
    return await get_database()
