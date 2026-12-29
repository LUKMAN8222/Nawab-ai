package com.nawab.ai.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "notes")
data class NoteEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val content: String,
    val isReminder: Boolean = false,
    val dueText: String? = null,
    val completed: Boolean = false,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "preferences")
data class PreferenceEntity(
    @PrimaryKey val prefKey: String,
    val prefValue: String,
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "messages")
data class ChatMessageEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val role: String,
    val text: String,
    val createdAt: Long = System.currentTimeMillis()
)

@Dao
interface NoteDao {
    @Query("SELECT * FROM notes ORDER BY createdAt DESC")
    fun observeAll(): Flow<List<NoteEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(note: NoteEntity): Long

    @Query("UPDATE notes SET completed = :completed WHERE id = :id")
    suspend fun setCompleted(id: Long, completed: Boolean)

    @Delete
    suspend fun delete(note: NoteEntity)
}

@Dao
interface PreferenceDao {
    @Query("SELECT * FROM preferences ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<PreferenceEntity>>

    @Query("SELECT * FROM preferences")
    suspend fun getAll(): List<PreferenceEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(pref: PreferenceEntity)

    @Delete
    suspend fun delete(pref: PreferenceEntity)
}

@Dao
interface ChatDao {
    @Query("SELECT * FROM messages ORDER BY createdAt ASC LIMIT 200")
    fun observeRecent(): Flow<List<ChatMessageEntity>>

    @Insert
    suspend fun insert(msg: ChatMessageEntity)

    @Query("DELETE FROM messages")
    suspend fun clearAll()
}

@Database(
    entities = [NoteEntity::class, PreferenceEntity::class, ChatMessageEntity::class],
    version = 1,
    exportSchema = false
)
abstract class NawabDatabase : RoomDatabase() {
    abstract fun noteDao(): NoteDao
    abstract fun preferenceDao(): PreferenceDao
    abstract fun chatDao(): ChatDao

    companion object {
        @Volatile
        private var INSTANCE: NawabDatabase? = null

        fun getInstance(context: Context): NawabDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    NawabDatabase::class.java,
                    "nawab_ai.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
